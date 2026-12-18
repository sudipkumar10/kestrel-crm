import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import {
  knowledgeSourceTypeToDb,
  mapDocumentChunksToUi,
  mapKnowledgeSourceRowToUi,
} from "@/lib/crm/mappers";
import {
  buildIngestPreviewChunks,
  dispatchN8nWebhook,
  logN8nExecution,
} from "@/lib/n8n/client";
import type { KnowledgeSource } from "@/types/crm";
import type { Json } from "@/types/database";
import { requireWorkspaceAccess } from "../_helpers";

const ingestRequestSchema = z.object({
  workspace_id: z.string().trim().min(1),
  title: z.string().trim().min(1).max(200),
  source_type: z.enum(["Website", "PDF Document", "Notion", "REST API"]),
  url_or_path: z.string().trim().min(1).max(1000),
  sync_frequency: z.enum(["Hourly", "Daily", "Manual"]).default("Daily"),
  size_label: z.string().trim().max(80).default("Indexed"),
  crawl_subpages: z.boolean().optional(),
  estimated_chunks: z.number().int().min(1).max(5000).optional(),
});

export async function POST(req: NextRequest) {
  let rawJson: unknown;
  try {
    rawJson = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = ingestRequestSchema.safeParse(rawJson);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid ingestion payload.",
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const access = await requireWorkspaceAccess(input.workspace_id, [
    "super_admin",
    "team_admin",
    "ai_engineer",
  ]);
  if (!access.ok) return access.response;

  const targetChunks =
    input.estimated_chunks ?? (input.crawl_subpages ? 128 : 64);

  if (access.isDemoMode || !access.supabase) {
    const simId = `kb-${Date.now()}`;
    const previewChunks = buildIngestPreviewChunks({
      sourceId: simId,
      title: input.title,
      urlOrPath: input.url_or_path,
      sourceTypeLabel: input.source_type,
      syncFrequency: input.sync_frequency,
      sizeLabel: input.size_label,
      chunkTargetCount: targetChunks,
    });
    const source: KnowledgeSource = {
      id: simId,
      title: input.title,
      type: input.source_type,
      urlOrPath: input.url_or_path,
      chunks: targetChunks,
      status: input.sync_frequency === "Manual" ? "Indexed" : "Auto-synced",
      lastSyncedAt: "Just now",
      sizeLabel: input.size_label,
      syncFrequency: input.sync_frequency,
      crawlSubpages: input.crawl_subpages,
    };
    return NextResponse.json({
      ok: true,
      mode: "simulation",
      source,
      chunks: previewChunks.map((c, idx) => ({
        id: `chk-${simId}-${idx + 1}`,
        sourceId: simId,
        chunkIndex: c.chunk_index,
        sectionTag: c.metadata.sectionTag,
        text: c.content,
        similarity: c.metadata.similarity,
        tokens: c.metadata.tokens,
        updatedAt: "Just now",
      })),
    });
  }

  const supabase = access.supabase;
  const dbSourceType = knowledgeSourceTypeToDb(input.source_type);

  const { data: insertedRow, error: insertErr } = await supabase
    .from("knowledge_sources")
    .insert({
      workspace_id: access.workspaceId,
      name: input.title,
      source_type: dbSourceType,
      source_url: input.url_or_path,
      sync_status: "syncing",
      auto_sync: input.sync_frequency !== "Manual",
      sync_frequency: input.sync_frequency,
      chunk_count: 0,
      size_label: input.size_label,
      last_synced_at: null,
      error_message: null,
    })
    .select("*")
    .single();

  if (insertErr || !insertedRow) {
    return NextResponse.json(
      { ok: false, error: insertErr?.message ?? "Failed to create source." },
      { status: 500 }
    );
  }

  const dispatch = await dispatchN8nWebhook({
    kind: "ingest",
    workspaceId: access.workspaceId,
    payload: {
      source_id: insertedRow.id,
      source_type: dbSourceType,
      source_url: input.url_or_path,
      name: input.title,
      metadata: {
        sync_frequency: input.sync_frequency,
        crawl_subpages: Boolean(input.crawl_subpages),
        size_label: input.size_label,
        requested_by: access.userId,
      },
    },
  });

  if (dispatch.mode === "live_n8n") {
    if (dispatch.errorMessage) {
      const { data: erroredRow } = await supabase
        .from("knowledge_sources")
        .update({
          sync_status: "error",
          error_message: dispatch.errorMessage,
        })
        .eq("workspace_id", access.workspaceId)
        .eq("id", insertedRow.id)
        .select("*")
        .single();

      await logN8nExecution({
        workspaceId: access.workspaceId,
        triggerTypeHint: "webhook",
        nameHint: "ingest",
        status: "failed",
        triggerSource: `Knowledge Ingest · ${input.title}`,
        durationMs: dispatch.durationMs,
        requestPayload: {
          source_id: insertedRow.id,
          source_url: input.url_or_path,
        },
        responsePayload: dispatch.responseBody ?? {},
        errorMessage: dispatch.errorMessage,
      });

      return NextResponse.json(
        {
          ok: false,
          mode: "live_n8n",
          error: dispatch.errorMessage,
          source: mapKnowledgeSourceRowToUi(erroredRow ?? insertedRow),
          chunks: [],
        },
        { status: 502 }
      );
    }

    // Check if n8n returned chunks inline synchronously
    const inlineChunks = Array.isArray(dispatch.responseBody?.chunks)
      ? (dispatch.responseBody.chunks as Array<{
          chunk_index?: number;
          content?: string;
          metadata?: Record<string, unknown>;
        }>)
      : null;

    if (inlineChunks && inlineChunks.length > 0) {
      const chunkRows = inlineChunks
        .filter((c) => typeof c.content === "string" && c.content.trim().length > 0)
        .map((c, idx) => ({
          workspace_id: access.workspaceId,
          source_id: insertedRow.id,
          chunk_index: c.chunk_index ?? idx + 1,
          content: c.content!.trim(),
          metadata: (c.metadata ?? { sectionTag: "n8n Ingested", tokens: 150 }) as Json,
        }));

      const dbForChunks = isSupabaseAdminConfigured()
        ? createAdminClient()
        : supabase;
      const { data: insertedChunks } = await dbForChunks
        .from("document_chunks")
        .insert(chunkRows)
        .select("*");

      const countFromN8n =
        typeof dispatch.responseBody?.chunk_count === "number"
          ? dispatch.responseBody.chunk_count
          : chunkRows.length;

      const { data: indexedRow } = await supabase
        .from("knowledge_sources")
        .update({
          sync_status: "indexed",
          chunk_count: countFromN8n,
          last_synced_at: new Date().toISOString(),
          error_message: null,
        })
        .eq("workspace_id", access.workspaceId)
        .eq("id", insertedRow.id)
        .select("*")
        .single();

      await logN8nExecution({
        workspaceId: access.workspaceId,
        triggerTypeHint: "webhook",
        nameHint: "ingest",
        status: "success",
        triggerSource: `Knowledge Ingest · ${input.title}`,
        durationMs: dispatch.durationMs,
        requestPayload: { source_id: insertedRow.id, source_url: input.url_or_path },
        responsePayload: { chunk_count: countFromN8n, mode: "live_n8n" },
      });

      return NextResponse.json({
        ok: true,
        mode: "live_n8n",
        source: mapKnowledgeSourceRowToUi(indexedRow ?? insertedRow),
        chunks: mapDocumentChunksToUi(insertedChunks ?? [])[insertedRow.id] ?? [],
      });
    }

    // Async n8n pipeline dispatched; callback /api/n8n/callbacks/ingest will mark 'indexed'
    await logN8nExecution({
      workspaceId: access.workspaceId,
      triggerTypeHint: "webhook",
      nameHint: "ingest",
      status: "success",
      triggerSource: `Knowledge Ingest Dispatched · ${input.title}`,
      durationMs: dispatch.durationMs,
      requestPayload: { source_id: insertedRow.id, source_url: input.url_or_path },
      responsePayload: dispatch.responseBody ?? { status: "syncing" },
    });

    return NextResponse.json({
      ok: true,
      mode: "live_n8n",
      pendingCallback: true,
      source: mapKnowledgeSourceRowToUi(insertedRow),
      chunks: [],
    });
  }

  // Local simulation fallback: write real document_chunks + mark 'indexed' in Supabase
  const previewChunks = buildIngestPreviewChunks({
    sourceId: insertedRow.id,
    title: input.title,
    urlOrPath: input.url_or_path,
    sourceTypeLabel: input.source_type,
    syncFrequency: input.sync_frequency,
    sizeLabel: input.size_label,
    chunkTargetCount: targetChunks,
  });

  const dbForChunks = isSupabaseAdminConfigured()
    ? createAdminClient()
    : supabase;

  const { data: insertedChunkRows } = await dbForChunks
    .from("document_chunks")
    .insert(
      previewChunks.map((c) => ({
        workspace_id: access.workspaceId,
        source_id: insertedRow.id,
        chunk_index: c.chunk_index,
        content: c.content,
        metadata: c.metadata as unknown as Json,
      }))
    )
    .select("*");

  const { data: updatedRow } = await supabase
    .from("knowledge_sources")
    .update({
      sync_status: "indexed",
      chunk_count: targetChunks,
      last_synced_at: new Date().toISOString(),
      error_message: null,
    })
    .eq("workspace_id", access.workspaceId)
    .eq("id", insertedRow.id)
    .select("*")
    .single();

  await logN8nExecution({
    workspaceId: access.workspaceId,
    triggerTypeHint: "webhook",
    nameHint: "ingest",
    status: "success",
    triggerSource: `Knowledge Ingest (Simulation) · ${input.title}`,
    durationMs: dispatch.durationMs,
    requestPayload: {
      source_id: insertedRow.id,
      source_type: dbSourceType,
      source_url: input.url_or_path,
    },
    responsePayload: {
      mode: "simulation",
      chunk_count: targetChunks,
      status: "indexed",
    },
  });

  return NextResponse.json({
    ok: true,
    mode: "simulation",
    source: mapKnowledgeSourceRowToUi(updatedRow ?? insertedRow),
    chunks:
      mapDocumentChunksToUi(insertedChunkRows ?? [])[insertedRow.id] ?? [],
  });
}
