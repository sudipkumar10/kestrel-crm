import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import {
  knowledgeSourceTypeToUi,
  mapKnowledgeSourceRowToUi,
} from "@/lib/crm/mappers";
import {
  buildIngestPreviewChunks,
  dispatchN8nWebhook,
  logN8nExecution,
} from "@/lib/n8n/client";
import { getSiteUrl } from "@/lib/supabase/url";
import type { Json } from "@/types/database";
import { requireWorkspaceAccess } from "../_helpers";

const resyncSchema = z.object({
  workspace_id: z.string().trim().min(1),
  source_id: z.string().trim().min(1),
  current_chunks: z.number().int().min(0).optional(),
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

  const parsed = resyncSchema.safeParse(rawJson);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid re-sync payload.",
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

  if (access.isDemoMode || !access.supabase) {
    return NextResponse.json({
      ok: true,
      mode: "simulation",
      signed: false,
      source_id: input.source_id,
      chunk_count: Math.max(48, input.current_chunks ?? 48),
    });
  }

  const supabase = access.supabase;

  const { data: sourceRow, error: fetchErr } = await supabase
    .from("knowledge_sources")
    .select("*")
    .eq("workspace_id", access.workspaceId)
    .eq("id", input.source_id)
    .maybeSingle();

  if (fetchErr || !sourceRow) {
    return NextResponse.json(
      { ok: false, error: "Knowledge source not found in workspace." },
      { status: 404 }
    );
  }

  await supabase
    .from("knowledge_sources")
    .update({ sync_status: "syncing", error_message: null })
    .eq("workspace_id", access.workspaceId)
    .eq("id", sourceRow.id);

  const callbackUrl = `${getSiteUrl(req.headers).replace(/\/+$/, "")}/api/n8n/callbacks/ingest`;

  const dispatch = await dispatchN8nWebhook({
    kind: "resync",
    workspaceId: access.workspaceId,
    payload: {
      source_id: sourceRow.id,
      source_type: sourceRow.source_type,
      source_url: sourceRow.source_url,
      name: sourceRow.name,
      sync_frequency: sourceRow.sync_frequency,
      callback_url: callbackUrl,
    },
  });

  if (dispatch.httpStatus === 400 && dispatch.errorMessage) {
    await supabase
      .from("knowledge_sources")
      .update({
        sync_status: "error",
        error_message: dispatch.errorMessage,
      })
      .eq("workspace_id", access.workspaceId)
      .eq("id", sourceRow.id);

    return NextResponse.json(
      {
        ok: false,
        mode: dispatch.mode,
        signed: false,
        target_url: dispatch.targetUrl,
        error: dispatch.errorMessage,
      },
      { status: 400 }
    );
  }

  if (dispatch.mode === "live_n8n") {
    if (dispatch.errorMessage) {
      await supabase
        .from("knowledge_sources")
        .update({
          sync_status: "error",
          error_message: dispatch.errorMessage,
        })
        .eq("workspace_id", access.workspaceId)
        .eq("id", sourceRow.id);

      await logN8nExecution({
        workspaceId: access.workspaceId,
        triggerTypeHint: "cron",
        nameHint: "sync",
        status: "failed",
        triggerSource: `Knowledge Re-sync · ${sourceRow.name}`,
        durationMs: dispatch.durationMs,
        requestPayload: {
          source_id: sourceRow.id,
          source_url: sourceRow.source_url,
          target_url: dispatch.targetUrl,
          signed: dispatch.signed,
        },
        responsePayload: dispatch.responseBody ?? {},
        errorMessage: dispatch.errorMessage,
      });

      return NextResponse.json(
        {
          ok: false,
          mode: "live_n8n",
          signed: dispatch.signed,
          target_url: dispatch.targetUrl,
          error: dispatch.errorMessage,
        },
        { status: 502 }
      );
    }

    const logged = await logN8nExecution({
      workspaceId: access.workspaceId,
      triggerTypeHint: "cron",
      nameHint: "sync",
      status: "success",
      triggerSource: `Knowledge Re-sync Dispatched · ${sourceRow.name}`,
      durationMs: dispatch.durationMs,
      requestPayload: {
        source_id: sourceRow.id,
        source_url: sourceRow.source_url,
        callback_url: callbackUrl,
        target_url: dispatch.targetUrl,
        signed: dispatch.signed,
      },
      responsePayload: dispatch.responseBody ?? { status: "syncing" },
    });

    return NextResponse.json({
      ok: true,
      mode: "live_n8n",
      signed: dispatch.signed,
      target_url: dispatch.targetUrl,
      pendingCallback: true,
      log_id: logged.logId,
      warning:
        logged.logId === null
          ? "No row was written to n8n_execution_logs (create at least one workflow in /automation/workflows)."
          : null,
      source: mapKnowledgeSourceRowToUi({ ...sourceRow, sync_status: "syncing" }),
    });
  }

  // Simulation fallback: mark indexed & ensure chunks exist
  const finalChunkCount = Math.max(
    48,
    sourceRow.chunk_count || input.current_chunks || 48
  );

  const dbForChunks = isSupabaseAdminConfigured()
    ? createAdminClient()
    : supabase;
  const { count: existingChunkCount } = await dbForChunks
    .from("document_chunks")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", access.workspaceId)
    .eq("source_id", sourceRow.id);

  if (!existingChunkCount || existingChunkCount === 0) {
    const previewChunks = buildIngestPreviewChunks({
      sourceId: sourceRow.id,
      title: sourceRow.name,
      urlOrPath: sourceRow.source_url,
      sourceTypeLabel: knowledgeSourceTypeToUi(sourceRow.source_type),
      syncFrequency: sourceRow.sync_frequency,
      sizeLabel: sourceRow.size_label ?? "Indexed",
      chunkTargetCount: finalChunkCount,
    });
    await dbForChunks.from("document_chunks").insert(
      previewChunks.map((c) => ({
        workspace_id: access.workspaceId,
        source_id: sourceRow.id,
        chunk_index: c.chunk_index,
        content: c.content,
        metadata: c.metadata as unknown as Json,
      }))
    );
  }

  const { data: updatedRow, error: updateErr } = await supabase
    .from("knowledge_sources")
    .update({
      sync_status: "indexed",
      chunk_count: finalChunkCount,
      last_synced_at: new Date().toISOString(),
      error_message: null,
    })
    .eq("workspace_id", access.workspaceId)
    .eq("id", sourceRow.id)
    .select("*")
    .single();

  if (updateErr) {
    return NextResponse.json(
      { ok: false, error: updateErr.message },
      { status: 500 }
    );
  }

  await logN8nExecution({
    workspaceId: access.workspaceId,
    triggerTypeHint: "cron",
    nameHint: "sync",
    status: "success",
    triggerSource: `Knowledge Re-sync (Simulation) · ${sourceRow.name}`,
    durationMs: dispatch.durationMs,
    requestPayload: {
      source_id: sourceRow.id,
      source_url: sourceRow.source_url,
      signed: false,
    },
    responsePayload: {
      mode: "simulation",
      signed: false,
      chunk_count: finalChunkCount,
    },
  });

  return NextResponse.json({
    ok: true,
    mode: "simulation",
    signed: false,
    target_url: dispatch.targetUrl,
    source: mapKnowledgeSourceRowToUi(updatedRow ?? sourceRow),
    chunk_count: finalChunkCount,
  });
}
