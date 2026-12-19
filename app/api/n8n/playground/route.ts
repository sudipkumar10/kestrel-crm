import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { EMPTY_AI_PERSONA_CONFIG } from "@/lib/crm/defaults";
import {
  mapAgentConfigRowToUi,
  mapDocumentChunksToUi,
  mapKnowledgeSourceRowToUi,
} from "@/lib/crm/mappers";
import {
  dispatchN8nWebhook,
  evaluateServerRagTurn,
  logN8nExecution,
} from "@/lib/n8n/client";
import type {
  AiPersonaConfig,
  KnowledgeChunkPreview,
  KnowledgeSource,
} from "@/types/crm";
import { requireWorkspaceAccess } from "../_helpers";

const playgroundSchema = z.object({
  workspace_id: z.string().trim().min(1),
  prompt: z.string().trim().min(1).max(4000),
  preset_label: z.string().trim().max(120).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant", "ai"]),
        content: z.string().max(4000),
      })
    )
    .max(20)
    .optional(),
  overrides: z
    .object({
      name: z.string().trim().max(100).optional(),
      tone: z
        .enum([
          "Consultative & Executive",
          "Direct & Technical",
          "Warm & Conversational",
        ])
        .optional(),
      model: z.string().trim().max(120).optional(),
      systemPrompt: z.string().trim().max(6000).optional(),
      temperature: z.number().min(0).max(2).optional(),
      topK: z.number().int().min(1).max(20).optional(),
      confidenceThreshold: z.number().min(0).max(1).optional(),
      requireCitation: z.boolean().optional(),
      strictFallback: z.boolean().optional(),
      slackAlertChannel: z.string().trim().max(80).optional(),
      crmSyncEnabled: z.boolean().optional(),
      sourceScopes: z.array(z.string()).optional(),
    })
    .optional(),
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

  const parsed = playgroundSchema.safeParse(rawJson);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Invalid playground query payload.",
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const access = await requireWorkspaceAccess(input.workspace_id);
  if (!access.ok) return access.response;

  let persona: AiPersonaConfig = EMPTY_AI_PERSONA_CONFIG;
  let sources: KnowledgeSource[] = [];
  let chunksBySource: Record<string, KnowledgeChunkPreview[]> = {};

  if (!access.isDemoMode && access.supabase) {
    const supabase = access.supabase;
    const [agentRes, sourcesRes, chunksRes] = await Promise.all([
      supabase
        .from("agent_configs")
        .select("*")
        .eq("workspace_id", access.workspaceId)
        .maybeSingle(),
      supabase
        .from("knowledge_sources")
        .select("*")
        .eq("workspace_id", access.workspaceId)
        .order("created_at", { ascending: false }),
      supabase
        .from("document_chunks")
        .select("*")
        .eq("workspace_id", access.workspaceId)
        .order("chunk_index", { ascending: true }),
    ]);

    sources = (sourcesRes.data ?? []).map(mapKnowledgeSourceRowToUi);
    const activeSourceIds = sources.map((s) => s.id);
    const mappedAgent = mapAgentConfigRowToUi(agentRes.data);
    persona = {
      ...mappedAgent,
      sourceScopes:
        mappedAgent.sourceScopes.length > 0
          ? mappedAgent.sourceScopes
          : activeSourceIds,
    };

    chunksBySource = mapDocumentChunksToUi(chunksRes.data ?? []);
  }

  if (input.overrides) {
    persona = {
      ...persona,
      name: input.overrides.name ?? persona.name,
      tone: input.overrides.tone ?? persona.tone,
      model: input.overrides.model ?? persona.model,
      systemPrompt: input.overrides.systemPrompt ?? persona.systemPrompt,
      temperature: input.overrides.temperature ?? persona.temperature,
      topK: input.overrides.topK ?? persona.topK,
      confidenceThreshold:
        input.overrides.confidenceThreshold ?? persona.confidenceThreshold,
      requireCitation:
        input.overrides.requireCitation ?? persona.requireCitation,
      strictFallback: input.overrides.strictFallback ?? persona.strictFallback,
      slackAlertChannel:
        input.overrides.slackAlertChannel ?? persona.slackAlertChannel,
      crmSyncEnabled: input.overrides.crmSyncEnabled ?? persona.crmSyncEnabled,
      sourceScopes: input.overrides.sourceScopes ?? persona.sourceScopes,
    };
  }

  const dispatch = await dispatchN8nWebhook({
    kind: "playground",
    workspaceId: access.workspaceId,
    payload: {
      message: input.prompt,
      preset_label: input.preset_label ?? null,
      history: input.history ?? [],
      persona_config: {
        agent_name: persona.name,
        tone: persona.tone,
        llm_model: persona.model,
        system_prompt: persona.systemPrompt,
        temperature: persona.temperature,
        top_k: persona.topK,
        confidence_threshold: persona.confidenceThreshold,
        require_citations: persona.requireCitation,
        strict_fallback: persona.strictFallback,
        slack_alert_channel: persona.slackAlertChannel,
        sync_qualified_leads: persona.crmSyncEnabled,
        selected_source_ids: persona.sourceScopes,
      },
    },
  });

  if (dispatch.httpStatus === 400 && dispatch.errorMessage) {
    return NextResponse.json(
      {
        ok: false,
        mode: dispatch.mode,
        signed: false,
        target_url: dispatch.targetUrl,
        error: dispatch.errorMessage,
        error_message: dispatch.errorMessage,
      },
      { status: 400 }
    );
  }

  if (dispatch.mode === "live_n8n") {
    if (dispatch.errorMessage) {
      const logResult = await logN8nExecution({
        workspaceId: access.workspaceId,
        triggerTypeHint: "webhook",
        nameHint: "triage",
        status: "failed",
        triggerSource: `Test Playground · ${input.preset_label ?? "Custom Query"}`,
        durationMs: dispatch.durationMs,
        requestPayload: {
          prompt: input.prompt,
          model: persona.model,
          top_k: persona.topK,
          target_url: dispatch.targetUrl,
          signed: dispatch.signed,
        },
        responsePayload: {
          mode: "live_n8n",
          signed: dispatch.signed,
          http_status: dispatch.httpStatus,
          body: dispatch.responseBody ?? null,
        },
        errorMessage: dispatch.errorMessage,
      });

      const warning =
        !logResult.logId && !access.isDemoMode
          ? "No workflow record exists in n8n_workflows for this workspace, so this failed run was not written to n8n_execution_logs."
          : null;

      return NextResponse.json(
        {
          ok: false,
          mode: "live_n8n",
          signed: dispatch.signed,
          target_url: dispatch.targetUrl,
          log_id: logResult.logId,
          warning,
          error: dispatch.errorMessage,
          error_message: dispatch.errorMessage,
        },
        { status: 502 }
      );
    }

    const body = dispatch.responseBody;
    const hasReply =
      body &&
      (typeof body.reply_markdown === "string" || typeof body.reply === "string");

    if (!hasReply) {
      const formatError =
        "n8n playground workflow returned HTTP 200 without a string 'reply_markdown' or 'reply' field.";
      const logResult = await logN8nExecution({
        workspaceId: access.workspaceId,
        triggerTypeHint: "webhook",
        nameHint: "triage",
        status: "failed",
        triggerSource: `Test Playground · ${input.preset_label ?? "Custom Query"}`,
        durationMs: dispatch.durationMs,
        requestPayload: {
          prompt: input.prompt,
          model: persona.model,
          top_k: persona.topK,
          target_url: dispatch.targetUrl,
          signed: dispatch.signed,
        },
        responsePayload: {
          mode: "live_n8n",
          signed: dispatch.signed,
          http_status: dispatch.httpStatus,
          body: body ?? null,
        },
        errorMessage: formatError,
      });

      const warning =
        !logResult.logId && !access.isDemoMode
          ? "No workflow record exists in n8n_workflows for this workspace, so this failed run was not written to n8n_execution_logs."
          : null;

      return NextResponse.json(
        {
          ok: false,
          mode: "live_n8n",
          signed: dispatch.signed,
          target_url: dispatch.targetUrl,
          log_id: logResult.logId,
          warning,
          error: formatError,
          error_message: formatError,
        },
        { status: 502 }
      );
    }

    const replyMarkdown =
      (typeof body.reply_markdown === "string"
        ? body.reply_markdown
        : (body.reply as string)) ?? "";
    const rawConfidence =
      typeof body.confidence === "number" && Number.isFinite(body.confidence)
        ? body.confidence
        : 0.9;
    const confidence = Math.max(0, Math.min(1, rawConfidence));

    const rawCitations = Array.isArray(body.citations) ? body.citations : [];
    const citations = rawCitations
      .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === "object"))
      .map((c, idx) => ({
        sourceId: String(c.sourceId ?? c.source_id ?? `cite-${idx + 1}`),
        title: String(c.title ?? c.source_name ?? c.name ?? "Knowledge Source"),
        relevance: Math.max(
          0,
          Math.min(
            1,
            typeof c.relevance === "number" && Number.isFinite(c.relevance)
              ? c.relevance
              : typeof c.similarity === "number" && Number.isFinite(c.similarity)
              ? c.similarity
              : confidence
          )
        ),
      }));

    const rawChunks = Array.isArray(body.retrieved_chunks)
      ? body.retrieved_chunks
      : [];
    const retrievedChunks = rawChunks
      .filter((ch): ch is Record<string, unknown> => Boolean(ch && typeof ch === "object"))
      .map((ch, idx) => {
        const text = String(ch.text ?? ch.content ?? "");
        const meta =
          ch.metadata && typeof ch.metadata === "object"
            ? (ch.metadata as Record<string, unknown>)
            : null;
        return {
          id: String(ch.id ?? `chunk-${idx + 1}`),
          sourceId: String(ch.sourceId ?? ch.source_id ?? "unknown"),
          chunkIndex:
            typeof ch.chunkIndex === "number"
              ? ch.chunkIndex
              : typeof ch.chunk_index === "number"
              ? ch.chunk_index
              : idx + 1,
          text,
          sectionTag: String(
            ch.sectionTag ?? ch.section_tag ?? meta?.sectionTag ?? "pgvector"
          ),
          tokens:
            typeof ch.tokens === "number"
              ? ch.tokens
              : typeof meta?.tokens === "number"
              ? meta.tokens
              : Math.max(1, Math.round(text.length / 4)),
          similarity: Math.max(
            0,
            Math.min(
              1,
              typeof ch.similarity === "number" && Number.isFinite(ch.similarity)
                ? ch.similarity
                : confidence
            )
          ),
        };
      });

    const triggeredActions = Array.isArray(body.triggered_actions)
      ? body.triggered_actions.map((a) => String(a))
      : body.triggered_action
      ? [String(body.triggered_action)]
      : [];
    const tokensUsed =
      typeof body.tokens_used === "number" && Number.isFinite(body.tokens_used)
        ? body.tokens_used
        : Math.max(120, Math.round(replyMarkdown.length / 4));

    const logResult = await logN8nExecution({
      workspaceId: access.workspaceId,
      triggerTypeHint: "webhook",
      nameHint: "triage",
      status: confidence < persona.confidenceThreshold ? "warning" : "success",
      triggerSource: `Test Playground · ${input.preset_label ?? "Custom Query"}`,
      durationMs: dispatch.durationMs,
      requestPayload: {
        prompt: input.prompt,
        model: persona.model,
        top_k: persona.topK,
        target_url: dispatch.targetUrl,
        signed: dispatch.signed,
      },
      responsePayload: {
        mode: "live_n8n",
        signed: dispatch.signed,
        confidence,
        citations_count: citations.length,
        retrieved_chunks_count: retrievedChunks.length,
        triggered_actions: triggeredActions,
      },
    });

    const warning =
      !logResult.logId && !access.isDemoMode
        ? "No workflow record exists in n8n_workflows for this workspace, so this run was not written to n8n_execution_logs."
        : null;

    return NextResponse.json({
      ok: true,
      mode: "live_n8n",
      signed: dispatch.signed,
      target_url: dispatch.targetUrl,
      log_id: logResult.logId,
      warning,
      reply_markdown: replyMarkdown,
      citations,
      confidence,
      latency_ms: dispatch.durationMs,
      tokens_used: tokensUsed,
      triggered_actions: triggeredActions,
      triggered_action: triggeredActions[0] ?? null,
      retrieved_chunks: retrievedChunks,
      debug_payload:
        body.debug_payload && typeof body.debug_payload === "object"
          ? body.debug_payload
          : body,
    });
  }

  // Fallback to server-side RAG engine ONLY when no live n8n playground webhook is configured
  const sim = evaluateServerRagTurn({
    prompt: input.prompt,
    persona,
    sources,
    activeScopes: persona.sourceScopes,
    chunksBySource,
  });

  const triggeredActions = sim.triggeredAction ? [sim.triggeredAction] : [];

  const logResult = await logN8nExecution({
    workspaceId: access.workspaceId,
    triggerTypeHint: "webhook",
    nameHint: "triage",
    status: sim.confidence < persona.confidenceThreshold ? "warning" : "success",
    triggerSource: `Test Playground (Simulation) · ${input.preset_label ?? "Custom Query"}`,
    durationMs: sim.latencyMs,
    requestPayload: {
      prompt: input.prompt,
      model: persona.model,
      top_k: persona.topK,
      scoped_sources: persona.sourceScopes.length,
      target_url: dispatch.targetUrl,
      signed: false,
    },
    responsePayload: {
      mode: "simulation",
      signed: false,
      confidence: sim.confidence,
      citations_count: sim.citations.length,
      triggered_action: sim.triggeredAction,
    },
    errorMessage: dispatch.errorMessage,
  });

  const warning =
    !logResult.logId && !access.isDemoMode
      ? "No workflow record exists in n8n_workflows for this workspace, so this simulation run was not written to n8n_execution_logs."
      : null;

  return NextResponse.json({
    ok: true,
    mode: "simulation",
    signed: false,
    target_url: dispatch.targetUrl,
    log_id: logResult.logId,
    warning,
    fallback_reason: dispatch.errorMessage,
    reply_markdown: sim.replyMarkdown,
    citations: sim.citations,
    confidence: sim.confidence,
    latency_ms: sim.latencyMs,
    tokens_used: sim.tokensUsed,
    triggered_actions: triggeredActions,
    triggered_action: sim.triggeredAction,
    retrieved_chunks: sim.retrievedChunks,
    debug_payload: {
      ...sim.payload,
      gateway_mode: dispatch.mode,
      signed: false,
      workspace_id: access.workspaceId,
    },
  });
}
