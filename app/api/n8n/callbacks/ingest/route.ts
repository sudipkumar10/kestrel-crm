import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import {
  logN8nExecution,
  resolveWorkspaceN8nConfig,
  verifyN8nCallbackSignature,
} from "@/lib/n8n/client";
import type { Database, Json } from "@/types/database";

const callbackChunkSchema = z.object({
  chunk_index: z.number().int().min(0),
  content: z.string().trim().min(1).max(20_000),
  metadata: z.record(z.string(), z.unknown()).optional(),
  embedding: z.array(z.number().finite()).length(1536).optional(),
});

const ingestCallbackSchema = z
  .object({
    workspace_id: z.string().uuid(),
    source_id: z.string().uuid(),
    status: z.enum(["indexed", "error", "syncing"]).default("indexed"),
    chunk_count: z.number().int().min(0).optional(),
    error_message: z.string().trim().max(1000).nullable().optional(),
    size_label: z.string().trim().max(80).optional(),
    duration_ms: z.number().int().min(1).max(600_000).optional(),
    chunks: z.array(callbackChunkSchema).max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.chunks) return;
    const seen = new Set<number>();
    for (let i = 0; i < data.chunks.length; i += 1) {
      const idx = data.chunks[i].chunk_index;
      if (seen.has(idx)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate chunk_index (${idx}) in chunks array.`,
          path: ["chunks", i, "chunk_index"],
        });
        return;
      }
      seen.add(idx);
    }
  });

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured() || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Supabase admin configuration is required for callbacks." },
      { status: 503 }
    );
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to read callback body." },
      { status: 400 }
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON callback payload." },
      { status: 400 }
    );
  }

  const parsed = ingestCallbackSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid callback schema.",
      },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  const config = await resolveWorkspaceN8nConfig(payload.workspace_id);

  const authorized = verifyN8nCallbackSignature({
    rawBody,
    signatureHeader: req.headers.get("x-kestrel-signature"),
    secretHeader: req.headers.get("x-n8n-webhook-secret"),
    authHeader: req.headers.get("authorization"),
    expectedSecret: config.webhookSecret,
  });

  if (!authorized) {
    return NextResponse.json(
      { ok: false, error: "Invalid or missing n8n webhook signature." },
      { status: 401 }
    );
  }

  const admin = createAdminClient();

  const { data: existingSource, error: findErr } = await admin
    .from("knowledge_sources")
    .select("id, name, chunk_count")
    .eq("workspace_id", payload.workspace_id)
    .eq("id", payload.source_id)
    .maybeSingle();

  if (findErr || !existingSource) {
    return NextResponse.json(
      { ok: false, error: "Knowledge source not found in workspace." },
      { status: 404 }
    );
  }

  let embeddingsSaved = 0;
  if (payload.chunks && payload.chunks.length > 0) {
    const { error: deleteErr } = await admin
      .from("document_chunks")
      .delete()
      .eq("workspace_id", payload.workspace_id)
      .eq("source_id", payload.source_id);

    if (deleteErr) {
      return NextResponse.json(
        { ok: false, error: deleteErr.message },
        { status: 500 }
      );
    }

    const rowsToInsert = payload.chunks.map((c) => {
      if (c.embedding) embeddingsSaved += 1;
      return {
        workspace_id: payload.workspace_id,
        source_id: payload.source_id,
        chunk_index: c.chunk_index,
        content: c.content,
        metadata: (c.metadata ?? {}) as Json,
        embedding: c.embedding ? JSON.stringify(c.embedding) : null,
      };
    });

    const { error: chunkErr } = await admin
      .from("document_chunks")
      .insert(rowsToInsert);

    if (chunkErr) {
      await admin
        .from("knowledge_sources")
        .update({
          sync_status: "error",
          error_message: chunkErr.message,
        })
        .eq("workspace_id", payload.workspace_id)
        .eq("id", payload.source_id);

      return NextResponse.json(
        { ok: false, error: chunkErr.message },
        { status: 500 }
      );
    }
  }

  const finalChunkCount =
    payload.chunk_count ??
    payload.chunks?.length ??
    existingSource.chunk_count;

  const updateFields: Database["public"]["Tables"]["knowledge_sources"]["Update"] =
    {
      sync_status: payload.status,
      chunk_count: finalChunkCount,
      error_message:
        payload.status === "error"
          ? payload.error_message ?? "Ingestion failed in n8n pipeline."
          : null,
    };

  if (payload.status === "indexed") {
    updateFields.last_synced_at = new Date().toISOString();
  }
  if (payload.size_label) {
    updateFields.size_label = payload.size_label;
  }

  const { error: updateErr } = await admin
    .from("knowledge_sources")
    .update(updateFields)
    .eq("workspace_id", payload.workspace_id)
    .eq("id", payload.source_id);

  if (updateErr) {
    return NextResponse.json(
      { ok: false, error: updateErr.message },
      { status: 500 }
    );
  }

  const logged = await logN8nExecution({
    workspaceId: payload.workspace_id,
    triggerTypeHint: "webhook",
    nameHint: "ingest",
    status: payload.status === "error" ? "failed" : "success",
    triggerSource: `n8n Ingest Callback · ${existingSource.name}`,
    durationMs: payload.duration_ms ?? 320,
    requestPayload: {
      source_id: payload.source_id,
      chunks_received: payload.chunks?.length ?? 0,
      embeddings_saved: embeddingsSaved,
    },
    responsePayload: {
      status: payload.status,
      chunk_count: finalChunkCount,
      embeddings_saved: embeddingsSaved,
    },
    errorMessage: payload.error_message ?? null,
  });

  return NextResponse.json({
    ok: true,
    workspace_id: payload.workspace_id,
    source_id: payload.source_id,
    status: payload.status,
    chunk_count: finalChunkCount,
    embeddings_saved: embeddingsSaved,
    log_id: logged.logId,
  });
}
