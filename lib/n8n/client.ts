import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { simulateRagTurn } from "@/lib/ai-simulator";
import { isUuid } from "@/lib/crm/mappers";
import type {
  AiPersonaConfig,
  KnowledgeChunkPreview,
  KnowledgeSource,
  RagCitation,
} from "@/types/crm";
import type { Json, N8nExecutionStatus, N8nTriggerType } from "@/types/database";

if (typeof window !== "undefined") {
  throw new Error(
    "lib/n8n/client.ts is strictly server-only and cannot be imported in client components."
  );
}

export type N8nWebhookKind = "ingest" | "playground" | "resync" | "test";

export interface ResolvedN8nConfig {
  baseUrl: string | null;
  ingestUrl: string | null;
  playgroundUrl: string | null;
  resyncUrl: string | null;
  testUrl: string | null;
  webhookSecret: string | null;
}

export interface N8nDispatchResult {
  dispatched: boolean;
  mode: "live_n8n" | "simulation";
  targetUrl: string | null;
  httpStatus: number;
  durationMs: number;
  signed: boolean;
  responseBody: Record<string, unknown> | null;
  errorMessage: string | null;
}

const PLACEHOLDER_N8N_HOSTS = new Set([
  "n8n.kestrelcrm.io",
  "n8n.enterprise-cloud.io",
  "example.com",
  "n8n.example.com",
]);

function isPrivateOrLoopbackIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  return false;
}

export function validateOutboundWebhookUrl(
  rawUrl: string,
  allowedBaseUrl?: string | null
): { valid: true; url: URL } | { valid: false; reason: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: "Webhook URL is empty." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: "Webhook URL is not a valid URL." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      valid: false,
      reason: "Webhook URL must use http or https protocol.",
    };
  }

  const hostname = parsed.hostname.toLowerCase();

  let configuredEnvHost: string | null = null;
  const envBase = process.env.N8N_BASE_URL?.trim() || allowedBaseUrl?.trim();
  if (envBase) {
    try {
      configuredEnvHost = new URL(envBase).hostname.toLowerCase();
    } catch {
      configuredEnvHost = null;
    }
  }

  // Allow explicitly configured server-side N8N_BASE_URL host even if self-hosted
  const matchesServerConfiguredHost =
    configuredEnvHost !== null && hostname === configuredEnvHost;

  if (!matchesServerConfiguredHost) {
    if (
      hostname === "localhost" ||
      hostname === "::" ||
      hostname === "[::]" ||
      hostname === "::1" ||
      hostname === "[::1]" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      hostname === "metadata.google.internal" ||
      isPrivateOrLoopbackIpv4(hostname) ||
      hostname.startsWith("[::ffff:") ||
      hostname.startsWith("[fc") ||
      hostname.startsWith("[fd") ||
      hostname.startsWith("[fe80:") ||
      hostname.startsWith("fc") ||
      hostname.startsWith("fd") ||
      hostname.startsWith("fe80:")
    ) {
      return {
        valid: false,
        reason:
          "Blocked unsafe internal or loopback webhook target. Configure N8N_BASE_URL on the server for private deployments.",
      };
    }

    if (parsed.protocol !== "https:") {
      return {
        valid: false,
        reason: "External webhook URLs must use HTTPS.",
      };
    }
  }

  return { valid: true, url: parsed };
}

export function isPlaceholderN8nUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return true;
  try {
    const parsed = new URL(rawUrl);
    return PLACEHOLDER_N8N_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return true;
  }
}

export function signN8nPayload(bodyJson: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(bodyJson, "utf8")
    .digest("hex");
}

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyN8nCallbackSignature(params: {
  rawBody: string;
  signatureHeader: string | null;
  secretHeader: string | null;
  authHeader: string | null;
  expectedSecret: string | null;
}): boolean {
  const expected = params.expectedSecret?.trim();
  if (!expected) {
    return false;
  }

  if (params.signatureHeader) {
    const normalizedSig = params.signatureHeader
      .trim()
      .replace(/^sha256=/i, "")
      .toLowerCase();
    const expectedHmac = signN8nPayload(params.rawBody, expected).toLowerCase();
    if (safeTimingEqual(normalizedSig, expectedHmac)) {
      return true;
    }
  }

  if (params.secretHeader && safeTimingEqual(params.secretHeader.trim(), expected)) {
    return true;
  }

  if (params.authHeader) {
    const bearer = params.authHeader.trim().replace(/^Bearer\s+/i, "");
    if (safeTimingEqual(bearer, expected)) {
      return true;
    }
  }

  return false;
}

export async function resolveWorkspaceN8nConfig(
  workspaceId: string
): Promise<ResolvedN8nConfig> {
  const envBase = process.env.N8N_BASE_URL?.trim() || null;
  const envSecret = process.env.N8N_WEBHOOK_SECRET?.trim() || null;
  const envIngest = process.env.N8N_INGEST_WEBHOOK_URL?.trim() || null;
  const envPlayground = process.env.N8N_PLAYGROUND_WEBHOOK_URL?.trim() || null;
  const envResync = process.env.N8N_RESYNC_WEBHOOK_URL?.trim() || null;
  const envTest = process.env.N8N_TEST_WEBHOOK_URL?.trim() || null;

  let dbSecrets: {
    n8n_base_url: string | null;
    n8n_ingestion_webhook_url: string | null;
    n8n_chat_webhook_url: string | null;
    n8n_resync_webhook_url: string | null;
    n8n_webhook_hmac_secret_ciphertext: string | null;
  } | null = null;

  if (isSupabaseConfigured() && isSupabaseAdminConfigured() && isUuid(workspaceId)) {
    try {
      const admin = createAdminClient();
      const { data } = await admin
        .from("workspace_secrets")
        .select(
          "n8n_base_url, n8n_ingestion_webhook_url, n8n_chat_webhook_url, n8n_resync_webhook_url, n8n_webhook_hmac_secret_ciphertext"
        )
        .eq("workspace_id", workspaceId)
        .maybeSingle();
      dbSecrets = data;
    } catch {
      dbSecrets = null;
    }
  }

  const rawBaseUrl = envBase || dbSecrets?.n8n_base_url || null;
  const baseUrl = rawBaseUrl ? rawBaseUrl.replace(/\/+$/, "") : null;
  const joinBaseAndPath = (base: string, path: string) =>
    `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
  const buildFromBase = (path: string) =>
    baseUrl && !isPlaceholderN8nUrl(baseUrl)
      ? joinBaseAndPath(baseUrl, path)
      : null;

  const rawDbSecret = dbSecrets?.n8n_webhook_hmac_secret_ciphertext?.trim() || null;
  // Never pass an encrypted v1:... envelope as a plaintext HMAC key
  const usableDbSecret =
    rawDbSecret && !rawDbSecret.startsWith("v1:") ? rawDbSecret : null;

  return {
    baseUrl,
    ingestUrl:
      envIngest ||
      dbSecrets?.n8n_ingestion_webhook_url ||
      buildFromBase("/webhook/kestrel-ingest"),
    playgroundUrl:
      envPlayground ||
      dbSecrets?.n8n_chat_webhook_url ||
      buildFromBase("/webhook/kestrel-playground"),
    resyncUrl:
      envResync ||
      dbSecrets?.n8n_resync_webhook_url ||
      buildFromBase("/webhook/kestrel-resync"),
    testUrl: envTest || buildFromBase("/webhook/kestrel-test"),
    webhookSecret: envSecret || usableDbSecret || null,
  };
}

function buildN8nHttpErrorMessage(
  status: number,
  parsedBody: Record<string, unknown> | null,
  targetUrl: string
): string {
  const detail =
    (typeof parsedBody?.message === "string" && parsedBody.message.trim()) ||
    (typeof parsedBody?.hint === "string" && parsedBody.hint.trim()) ||
    (typeof parsedBody?.error === "string" && parsedBody.error.trim()) ||
    "";
  const detailSuffix = detail ? ` — ${detail}` : "";
  if (status === 404) {
    return `n8n webhook returned HTTP 404 for ${targetUrl}. Ensure the workflow is Active in n8n Cloud and uses the Production /webhook/ path (not /webhook-test/).${detailSuffix}`;
  }
  if (status === 401 || status === 403) {
    return `n8n webhook returned HTTP ${status} for ${targetUrl}. Verify N8N_WEBHOOK_SECRET and auth headers in n8n.${detailSuffix}`;
  }
  return `n8n webhook returned HTTP ${status}${detailSuffix}`;
}

export async function dispatchN8nWebhook(params: {
  kind: N8nWebhookKind;
  workspaceId: string;
  customUrl?: string | null;
  payload: Record<string, unknown>;
  timeoutMs?: number;
}): Promise<N8nDispatchResult> {
  const startedAt = Date.now();
  const config = await resolveWorkspaceN8nConfig(params.workspaceId);

  const candidateUrl =
    params.customUrl?.trim() ||
    (params.kind === "ingest"
      ? config.ingestUrl
      : params.kind === "playground"
      ? config.playgroundUrl
      : params.kind === "resync"
      ? config.resyncUrl
      : config.testUrl);

  if (!candidateUrl || isPlaceholderN8nUrl(candidateUrl)) {
    return {
      dispatched: false,
      mode: "simulation",
      targetUrl: candidateUrl ?? null,
      httpStatus: 200,
      durationMs: Math.max(45, Date.now() - startedAt),
      signed: false,
      responseBody: null,
      errorMessage: null,
    };
  }

  const validation = validateOutboundWebhookUrl(
    candidateUrl,
    process.env.N8N_BASE_URL ?? config.baseUrl
  );
  if (!validation.valid) {
    return {
      dispatched: false,
      mode: "simulation",
      targetUrl: candidateUrl,
      httpStatus: 400,
      durationMs: Math.max(10, Date.now() - startedAt),
      signed: false,
      responseBody: null,
      errorMessage: validation.reason,
    };
  }

  const timestamp = new Date().toISOString();
  const bodyJson = JSON.stringify({
    ...params.payload,
    workspace_id: params.workspaceId,
    dispatched_at: timestamp,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Kestrel-Timestamp": timestamp,
    "X-Kestrel-Workspace-Id": params.workspaceId,
    "X-Kestrel-Event": params.kind,
  };

  const hasSecret = Boolean(config.webhookSecret);
  if (config.webhookSecret) {
    headers["X-Kestrel-Signature"] = `sha256=${signN8nPayload(
      bodyJson,
      config.webhookSecret
    )}`;
    headers["Authorization"] = `Bearer ${config.webhookSecret}`;
  }

  try {
    const response = await fetch(validation.url.toString(), {
      method: "POST",
      headers,
      body: bodyJson,
      signal: AbortSignal.timeout(params.timeoutMs ?? 12_000),
      cache: "no-store",
    });

    const durationMs = Math.max(1, Date.now() - startedAt);
    const rawText = await response.text();
    let parsedBody: Record<string, unknown> | null = null;
    if (rawText) {
      try {
        const parsed = JSON.parse(rawText);
        parsedBody =
          parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? (parsed as Record<string, unknown>)
            : { data: parsed };
      } catch {
        parsedBody = { raw: rawText.slice(0, 2000) };
      }
    }

    if (!response.ok) {
      return {
        dispatched: true,
        mode: "live_n8n",
        targetUrl: validation.url.toString(),
        httpStatus: response.status,
        durationMs,
        signed: hasSecret,
        responseBody: parsedBody,
        errorMessage: buildN8nHttpErrorMessage(
          response.status,
          parsedBody,
          validation.url.toString()
        ),
      };
    }

    return {
      dispatched: true,
      mode: "live_n8n",
      targetUrl: validation.url.toString(),
      httpStatus: response.status,
      durationMs,
      signed: hasSecret,
      responseBody: parsedBody,
      errorMessage: null,
    };
  } catch (err) {
    const durationMs = Math.max(1, Date.now() - startedAt);
    const message =
      err instanceof Error ? err.message : "Failed to reach n8n webhook.";
    return {
      dispatched: true,
      mode: "live_n8n",
      targetUrl: validation.url.toString(),
      httpStatus: 502,
      durationMs,
      signed: hasSecret,
      responseBody: null,
      errorMessage: message,
    };
  }
}

export async function logN8nExecution(params: {
  workspaceId: string;
  preferredWorkflowId?: string | null;
  triggerTypeHint?: N8nTriggerType;
  nameHint?: string;
  status: N8nExecutionStatus;
  triggerSource: string;
  durationMs: number;
  requestPayload: Record<string, unknown>;
  responsePayload: Record<string, unknown>;
  errorMessage?: string | null;
}): Promise<{ logId: string | null; workflowId: string | null }> {
  if (!isSupabaseConfigured() || !isUuid(params.workspaceId)) {
    return {
      logId: `exec-sim-${Date.now()}`,
      workflowId: params.preferredWorkflowId ?? null,
    };
  }

  if (!isSupabaseAdminConfigured()) {
    return { logId: null, workflowId: params.preferredWorkflowId ?? null };
  }

  try {
    const admin = createAdminClient();
    let resolvedWorkflowId: string | null = null;
    let currentRunCount = 0;

    if (params.preferredWorkflowId && isUuid(params.preferredWorkflowId)) {
      const { data: matched } = await admin
        .from("n8n_workflows")
        .select("id, run_count")
        .eq("workspace_id", params.workspaceId)
        .eq("id", params.preferredWorkflowId)
        .maybeSingle();
      if (matched) {
        resolvedWorkflowId = matched.id;
        currentRunCount = matched.run_count ?? 0;
      }
    }

    if (!resolvedWorkflowId) {
      const { data: wfList } = await admin
        .from("n8n_workflows")
        .select("id, name, trigger_type, run_count")
        .eq("workspace_id", params.workspaceId)
        .limit(10);

      if (wfList && wfList.length > 0) {
        const hintLower = params.nameHint?.toLowerCase() ?? "";
        const best =
          (hintLower
            ? wfList.find((w) => w.name.toLowerCase().includes(hintLower))
            : undefined) ??
          (params.triggerTypeHint
            ? wfList.find((w) => w.trigger_type === params.triggerTypeHint)
            : undefined) ??
          wfList[0];

        if (best) {
          resolvedWorkflowId = best.id;
          currentRunCount = best.run_count ?? 0;
        }
      }
    }

    if (!resolvedWorkflowId) {
      return { logId: null, workflowId: null };
    }

    const { data: inserted, error: logErr } = await admin
      .from("n8n_execution_logs")
      .insert({
        workspace_id: params.workspaceId,
        workflow_id: resolvedWorkflowId,
        status: params.status,
        trigger_source: params.triggerSource,
        duration_ms: Math.max(1, Math.round(params.durationMs)),
        request_payload: params.requestPayload as Json,
        response_payload: params.responsePayload as Json,
        error_message: params.errorMessage ?? null,
      })
      .select("id")
      .single();

    if (logErr || !inserted) {
      return { logId: null, workflowId: resolvedWorkflowId };
    }

    await admin
      .from("n8n_workflows")
      .update({
        run_count: currentRunCount + 1,
        last_run_at: new Date().toISOString(),
      })
      .eq("workspace_id", params.workspaceId)
      .eq("id", resolvedWorkflowId);

    return { logId: inserted.id, workflowId: resolvedWorkflowId };
  } catch {
    return { logId: null, workflowId: null };
  }
}

export function buildIngestPreviewChunks(params: {
  sourceId: string;
  title: string;
  urlOrPath: string;
  sourceTypeLabel: string;
  syncFrequency: string;
  sizeLabel: string;
  chunkTargetCount: number;
}): Array<{
  chunk_index: number;
  content: string;
  metadata: { sectionTag: string; tokens: number; similarity: number };
}> {
  const hostOrSlug = params.urlOrPath.replace(/^https?:\/\//i, "").slice(0, 80);
  return [
    {
      chunk_index: 1,
      content: `Primary overview extracted from ${params.title} (${hostOrSlug}). Summarizes enterprise deployment specifications, SLA commitments, and verified customer policy details.`,
      metadata: {
        sectionTag: `${params.sourceTypeLabel} · Overview`,
        tokens: 174,
        similarity: 0.94,
      },
    },
    {
      chunk_index: 2,
      content: `Indexed knowledge segment (${params.sizeLabel}, ${params.syncFrequency} sync) split into ${params.chunkTargetCount} semantic chunks for Kestrel Concierge RAG grounding and citation tracing.`,
      metadata: {
        sectionTag: "Operational Guardrails",
        tokens: 152,
        similarity: 0.89,
      },
    },
    {
      chunk_index: 3,
      content: `Reference attributes for ${params.title}: eligible for hybrid dense vector search across Web Chat, Slack Connect, and AI Test Playground.`,
      metadata: {
        sectionTag: "Vector Metadata",
        tokens: 128,
        similarity: 0.86,
      },
    },
  ];
}

export function evaluateServerRagTurn(params: {
  prompt: string;
  persona: AiPersonaConfig;
  sources: KnowledgeSource[];
  activeScopes: string[];
  chunksBySource: Record<string, KnowledgeChunkPreview[]>;
}): {
  replyMarkdown: string;
  confidence: number;
  latencyMs: number;
  tokensUsed: number;
  triggeredAction: string | null;
  citations: RagCitation[];
  retrievedChunks: KnowledgeChunkPreview[];
  payload: Record<string, unknown>;
} {
  // First check keyword overlap against real indexed chunks in scoped sources
  const scopedIds = new Set(
    params.activeScopes.length > 0
      ? params.activeScopes
      : params.sources.map((s) => s.id)
  );
  const queryTerms = params.prompt
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  const scoredChunks: Array<{ chunk: KnowledgeChunkPreview; score: number }> = [];
  for (const src of params.sources) {
    if (!scopedIds.has(src.id)) continue;
    const chunks = params.chunksBySource[src.id] ?? [];
    for (const chunk of chunks) {
      const hay = `${src.title} ${chunk.sectionTag} ${chunk.text}`.toLowerCase();
      let hits = 0;
      for (const term of queryTerms) {
        if (hay.includes(term)) hits += 1;
      }
      if (hits > 0) {
        const computedSimilarity = Math.min(
          0.97,
          Number((0.74 + Math.min(hits, 4) * 0.055).toFixed(2))
        );
        scoredChunks.push({
          chunk: { ...chunk, similarity: computedSimilarity },
          score: hits,
        });
      }
    }
  }

  scoredChunks.sort((a, b) => b.score - a.score);

  const baseSim = simulateRagTurn({
    prompt: params.prompt,
    persona: params.persona,
    sources: params.sources,
    activeScopes: Array.from(scopedIds),
    chunksBySource: params.chunksBySource,
  });

  // If real DB chunks matched better than template mock source IDs, enrich retrievedChunks & citations
  if (scoredChunks.length > 0 && baseSim.retrievedChunks.length === 0 && baseSim.confidence >= 0.5) {
    const topChunks = scoredChunks
      .slice(0, params.persona.topK)
      .map((s) => s.chunk);
    const citations: RagCitation[] = params.persona.requireCitation
      ? topChunks.map((chk) => {
          const src = params.sources.find((s) => s.id === chk.sourceId);
          return {
            sourceId: chk.sourceId,
            title: src?.title ?? "Indexed Source",
            sourceType: src?.type ?? "Website",
            excerpt: chk.text,
            relevance: chk.similarity,
          };
        })
      : [];

    const summaryBullets = topChunks
      .slice(0, 2)
      .map((c) => `- ${c.text}`)
      .join("\n");

    return {
      ...baseSim,
      replyMarkdown: `Based on your indexed workspace knowledge base (**${params.persona.name}** · ${params.persona.tone}):\n\n${summaryBullets}`,
      confidence: topChunks[0]?.similarity ?? baseSim.confidence,
      citations,
      retrievedChunks: topChunks,
      payload: {
        ...baseSim.payload,
        retrieval_source: "supabase_document_chunks",
      },
    };
  }

  return baseSim;
}
