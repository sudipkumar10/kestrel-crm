import type {
  AiPersonaConfig,
  KnowledgeChunkPreview,
  KnowledgeSource,
  RagCitation,
} from "@/types/crm";

export interface SimulatedRagResult {
  replyMarkdown: string;
  confidence: number;
  latencyMs: number;
  tokensUsed: number;
  triggeredAction: string | null;
  citations: RagCitation[];
  retrievedChunks: KnowledgeChunkPreview[];
  payload: Record<string, unknown>;
}

export function getChunksForSource(
  source: KnowledgeSource,
  chunksBySource: Record<string, KnowledgeChunkPreview[]>
): KnowledgeChunkPreview[] {
  const existing = chunksBySource[source.id];
  if (existing && existing.length > 0) return existing;
  if (source.chunks === 0) return [];

  return [
    {
      id: `chk-${source.id}-1`,
      sourceId: source.id,
      chunkIndex: 1,
      sectionTag: `${source.type} Overview`,
      text: `Indexed knowledge segment extracted from ${source.title} (${source.urlOrPath}). Covers enterprise deployment architecture, operational guardrails, and verified customer answers.`,
      similarity: 0.91,
      tokens: 162,
      updatedAt: source.lastSyncedAt,
    },
    {
      id: `chk-${source.id}-2`,
      sourceId: source.id,
      chunkIndex: 2,
      sectionTag: "Reference Metadata",
      text: `Synchronized via ${source.syncFrequency} schedule (${source.sizeLabel}). Ready for semantic retrieval across Web Chat, Slack Connect, and Sandbox.`,
      similarity: 0.87,
      tokens: 138,
      updatedAt: source.lastSyncedAt,
    },
  ];
}

export function simulateRagTurn(params: {
  prompt: string;
  persona: AiPersonaConfig;
  sources: KnowledgeSource[];
  activeScopes: string[];
  chunksBySource: Record<string, KnowledgeChunkPreview[]>;
}): SimulatedRagResult {
  const { prompt, persona, sources, activeScopes, chunksBySource } = params;
  const lower = prompt.toLowerCase();

  const scopedSources = sources.filter(
    (s) =>
      activeScopes.includes(s.id) &&
      (s.status === "Indexed" || s.status === "Auto-synced" || s.status === "Syncing")
  );

  const isOutOfScope =
    lower.includes("bitcoin") ||
    lower.includes("stock") ||
    lower.includes("weather") ||
    lower.includes("scraper") ||
    lower.includes("recipe") ||
    scopedSources.length === 0;

  const isEscalation =
    lower.includes("redline") ||
    lower.includes("msa") ||
    lower.includes("discount") ||
    lower.includes("25%") ||
    lower.includes("baa") ||
    lower.includes("legal");

  const isPricing =
    lower.includes("price") ||
    lower.includes("pricing") ||
    lower.includes("cost") ||
    lower.includes("plan") ||
    lower.includes("seat");

  const isDemo =
    lower.includes("demo") ||
    lower.includes("tour") ||
    lower.includes("book") ||
    lower.includes("scim") ||
    lower.includes("okta");

  const isWebhook =
    lower.includes("webhook") ||
    lower.includes("rate") ||
    lower.includes("api") ||
    lower.includes("throughput");

  const candidateChunks: KnowledgeChunkPreview[] = [];
  for (const src of scopedSources) {
    const srcChunks = getChunksForSource(src, chunksBySource);
    candidateChunks.push(...srcChunks);
  }

  let selectedChunks: KnowledgeChunkPreview[] = [];
  let replyMarkdown = "";
  let confidence = 0.93;
  let triggeredAction: string | null = null;
  let latencyMs = 410;

  if (isOutOfScope) {
    confidence = 0.34;
    latencyMs = 285;
    selectedChunks = [];
    if (persona.strictFallback) {
      replyMarkdown = `I cannot verify an answer to that request within your active indexed Knowledge Base (${scopedSources.length} scoped sources).\n\nUnder **Strict Fallback** mode, I do not speculate outside verified documentation. Would you like me to connect you with a specialist in **${persona.slackAlertChannel}**?`;
      triggeredAction = `Guardrail: Strict Fallback Activated · Ready to route to ${persona.slackAlertChannel}`;
    } else {
      replyMarkdown =
        "This topic falls outside our standard enterprise CRM documentation, though our solutions team can discuss custom workflows during a discovery call.";
      triggeredAction = "Low Confidence Warning (< threshold)";
    }
  } else if (isEscalation) {
    confidence = 0.76;
    latencyMs = 520;
    selectedChunks = candidateChunks
      .filter((c) => c.sourceId === "kb-02" || c.sourceId === "kb-04")
      .slice(0, persona.topK);

    replyMarkdown =
      "Our **Enterprise Scale** tier supports a countersigned **HIPAA BAA** with zero-data-retention inference. However, custom **MSA redlines** and volume discounts **above 15%** require human review.\n\n- Escalated context and transcript to **" +
      persona.slackAlertChannel +
      "**\n- Tagged **Account Executive & Legal Ops** for same-day review";
    triggeredAction = `Slack Escalation -> ${persona.slackAlertChannel} (n8n Legal Workflow)`;
  } else if (isPricing) {
    confidence = 0.95;
    latencyMs = 390;
    selectedChunks = candidateChunks
      .filter((c) => c.sourceId === "kb-04" || c.sourceId === "kb-01")
      .slice(0, persona.topK);

    if (selectedChunks.length === 0 && persona.strictFallback) {
      confidence = 0.42;
      replyMarkdown =
        "The **Pricing & Packaging Matrix** source is currently excluded from your active source scope. Re-enable `2026 Enterprise Pricing & Packaging Matrix.pdf` to retrieve exact tier rates.";
      triggeredAction = "Scope Restriction: Pricing Source Excluded";
    } else {
      replyMarkdown =
        "**Enterprise Scale** is **$1,490/month** (billed annually) and includes:\n- **50,000 AI queries/month** & **10,000 vector chunks**\n- **15 human CRM seats** with Okta SCIM & Slack Connect routing\n- **Bi-directional n8n CRM sync** across deals and tasks";
      triggeredAction = persona.crmSyncEnabled
        ? "CRM Sync: Logged Pricing Intent (+12 Lead Score)"
        : null;
    }
  } else if (isDemo) {
    confidence = 0.96;
    latencyMs = 430;
    selectedChunks = candidateChunks
      .filter((c) => c.sourceId === "kb-03" || c.sourceId === "kb-04")
      .slice(0, persona.topK);

    replyMarkdown =
      "Yes—our **Enterprise** tier includes **SAML 2.0 SSO** and automated **Okta SCIM 2.0** directory sync for 50+ seats.\n\nI can book a 20-minute **Solutions Engineer architecture walkthrough** this week and sync your team profile directly to our AE pipeline.";
    triggeredAction = persona.crmSyncEnabled
      ? "n8n Action: Created Qualified Lead & Demo Booking Link"
      : "Demo Scheduling Prompted";
  } else if (isWebhook) {
    confidence = 0.93;
    latencyMs = 365;
    selectedChunks = candidateChunks
      .filter((c) => c.sourceId === "kb-05")
      .slice(0, persona.topK);

    replyMarkdown =
      "Our **Enterprise Webhook Gateway** sustains up to **60,000 events/hour** (`1,000 req/min`) with HMAC-SHA256 verification, exponential backoff, and idempotency keys.";
    triggeredAction = "Technical Spec Verified";
  } else {
    confidence = 0.89;
    latencyMs = 405;
    selectedChunks = candidateChunks.slice(0, Math.min(2, persona.topK));
    replyMarkdown = `Based on your indexed Knowledge Base, **${persona.name}** (${persona.tone}) handles enterprise security, Okta SCIM provisioning, webhook throughput, and Slack Connect escalations automatically.`;
    triggeredAction = persona.crmSyncEnabled
      ? "CRM Sync: Updated Thread Intent"
      : null;
  }

  if (confidence < persona.confidenceThreshold && !isOutOfScope) {
    triggeredAction = `Confidence ${Math.round(confidence * 100)}% < ${Math.round(
      persona.confidenceThreshold * 100
    )}% threshold -> Escalate to ${persona.slackAlertChannel}`;
  }

  const citations: RagCitation[] = persona.requireCitation
    ? selectedChunks.map((chk) => {
        const src = sources.find((s) => s.id === chk.sourceId);
        return {
          sourceId: chk.sourceId,
          title: src?.title ?? "Indexed Source",
          sourceType: src?.type ?? "Website",
          excerpt: chk.text,
          relevance: chk.similarity,
        };
      })
    : [];

  const tokensUsed =
    Math.round(replyMarkdown.length / 4) +
    selectedChunks.reduce((sum, c) => sum + c.tokens, 0) +
    120;

  const payload = {
    agent: persona.name,
    model: persona.model,
    tone: persona.tone,
    temperature: persona.temperature,
    top_k: persona.topK,
    confidence_threshold: persona.confidenceThreshold,
    require_citation: persona.requireCitation,
    strict_fallback: persona.strictFallback,
    scoped_source_ids: activeScopes,
    evaluation: {
      confidence_score: confidence,
      latency_ms: latencyMs,
      tokens_used: tokensUsed,
      citations_count: citations.length,
    },
    automation_dispatch: {
      crm_sync_enabled: persona.crmSyncEnabled,
      slack_channel: persona.slackAlertChannel,
      triggered_action: triggeredAction ?? "none",
    },
  };

  return {
    replyMarkdown,
    confidence,
    latencyMs,
    tokensUsed,
    triggeredAction,
    citations,
    retrievedChunks: selectedChunks,
    payload,
  };
}
