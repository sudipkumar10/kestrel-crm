import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AI_PERSONA_CONFIG,
  KNOWLEDGE_CHUNKS_BY_SOURCE,
  KNOWLEDGE_SOURCES,
} from "@/data/mock-data";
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

  let persona: AiPersonaConfig = AI_PERSONA_CONFIG;
  let sources: KnowledgeSource[] = KNOWLEDGE_SOURCES;
  let chunksBySource: Record<string, KnowledgeChunkPreview[]> =
    KNOWLEDGE_CHUNKS_BY_SOURCE;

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

  if (
    dispatch.mode === "live_n8n" &&
    !dispatch.errorMessage &&
    dispatch.responseBody &&
    (typeof dispatch.responseBody.reply_markdown === "string" ||
      typeof dispatch.responseBody.reply === "string")
  ) {
    const body = dispatch.responseBody;
    const replyMarkdown =
      (typeof body.reply_markdown === "string"
        ? body.reply_markdown
        : (body.reply as string)) ?? "";
    const confidence =
      typeof body.confidence === "number" ? body.confidence : 0.9;
    const citations = Array.isArray(body.citations) ? body.citations : [];
    const retrievedChunks = Array.isArray(body.retrieved_chunks)
      ? body.retrieved_chunks
      : [];
    const triggeredActions = Array.isArray(body.triggered_actions)
      ? body.triggered_actions
      : body.triggered_action
      ? [String(body.triggered_action)]
      : [];
    const tokensUsed =
      typeof body.tokens_used === "number"
        ? body.tokens_used
        : Math.max(120, Math.round(replyMarkdown.length / 4));

    await logN8nExecution({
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
      },
      responsePayload: {
        mode: "live_n8n",
        confidence,
        citations_count: citations.length,
        triggered_actions: triggeredActions,
      },
    });

    return NextResponse.json({
      ok: true,
      mode: "live_n8n",
      reply_markdown: replyMarkdown,
      citations,
      confidence,
      latency_ms: dispatch.durationMs,
      tokens_used: tokensUsed,
      triggered_actions: triggeredActions,
      triggered_action: triggeredActions[0] ?? null,
      retrieved_chunks: retrievedChunks,
      debug_payload: body.debug_payload ?? body,
    });
  }

  // Fallback to server-side RAG engine grounded on live workspace chunks & persona
  const sim = evaluateServerRagTurn({
    prompt: input.prompt,
    persona,
    sources,
    activeScopes: persona.sourceScopes,
    chunksBySource,
  });

  const triggeredActions = sim.triggeredAction ? [sim.triggeredAction] : [];

  await logN8nExecution({
    workspaceId: access.workspaceId,
    triggerTypeHint: "webhook",
    nameHint: "triage",
    status:
      dispatch.errorMessage || sim.confidence < persona.confidenceThreshold
        ? "warning"
        : "success",
    triggerSource: `Test Playground · ${input.preset_label ?? "Custom Query"}`,
    durationMs: sim.latencyMs,
    requestPayload: {
      prompt: input.prompt,
      model: persona.model,
      top_k: persona.topK,
      scoped_sources: persona.sourceScopes.length,
    },
    responsePayload: {
      mode: "simulation",
      confidence: sim.confidence,
      citations_count: sim.citations.length,
      triggered_action: sim.triggeredAction,
    },
    errorMessage: dispatch.errorMessage,
  });

  return NextResponse.json({
    ok: true,
    mode: "simulation",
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
      workspace_id: access.workspaceId,
    },
  });
}
