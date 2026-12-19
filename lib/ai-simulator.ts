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
  return chunksBySource[source.id] ?? [];
}

function scoreChunkAgainstPrompt(chunk: KnowledgeChunkPreview, terms: string[]): number {
  if (terms.length === 0) return 0;
  const hay = `${chunk.sectionTag} ${chunk.text}`.toLowerCase();
  let hits = 0;
  for (const term of terms) {
    if (hay.includes(term)) hits += 1;
  }
  return hits / terms.length;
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
  const terms = lower
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !["the", "and", "for", "with", "that", "this", "what", "are", "can", "you", "how", "does"].includes(w));

  const scopedSources = sources.filter(
    (s) =>
      (activeScopes.length === 0 || activeScopes.includes(s.id)) &&
      (s.status === "Indexed" || s.status === "Auto-synced" || s.status === "Syncing")
  );

  const candidateChunks: KnowledgeChunkPreview[] = [];
  for (const src of scopedSources) {
    candidateChunks.push(...getChunksForSource(src, chunksBySource));
  }

  const scoredChunks = candidateChunks
    .map((chunk) => {
      const lexical = scoreChunkAgainstPrompt(chunk, terms);
      const similarity = lexical > 0 ? Math.min(0.98, Number((0.65 + lexical * 0.33).toFixed(2))) : chunk.similarity * 0.5;
      return { chunk: { ...chunk, similarity }, lexical };
    })
    .filter((entry) => entry.lexical > 0)
    .sort((a, b) => b.chunk.similarity - a.chunk.similarity)
    .slice(0, persona.topK);

  const selectedChunks = scoredChunks.map((e) => e.chunk);
  const hasRealMatches = selectedChunks.length > 0;
  const confidence = hasRealMatches
    ? selectedChunks[0].similarity
    : scopedSources.length === 0
    ? 0
    : 0.25;

  const isEscalation =
    lower.includes("redline") ||
    lower.includes("msa") ||
    lower.includes("discount") ||
    lower.includes("baa") ||
    lower.includes("legal");

  const latencyMs = 240;
  let replyMarkdown = "";
  let triggeredAction: string | null = null;

  if (scopedSources.length === 0 || candidateChunks.length === 0) {
    replyMarkdown =
      "Your workspace does not have any indexed knowledge sources yet. Upload a document, URL, or API schema in **Knowledge Base** so responses can be grounded in your real data.";
    triggeredAction = "No indexed knowledge sources found";
  } else if (isEscalation) {
    replyMarkdown = hasRealMatches
      ? `Based on your indexed sources, this request involves legal or custom commercial terms that require human review.\n\n- Ready to route context to **${persona.slackAlertChannel}**`
      : `This request involves legal or custom commercial terms. I recommend escalating this thread to **${persona.slackAlertChannel}** for human review.`;
    triggeredAction = `Slack Escalation -> ${persona.slackAlertChannel}`;
  } else if (!hasRealMatches) {
    if (persona.strictFallback) {
      replyMarkdown = `I could not find supporting passages for that question in your active Knowledge Base (${scopedSources.length} indexed source${scopedSources.length === 1 ? "" : "s"}).\n\nUnder **Strict Fallback** mode, I do not speculate outside verified documentation. Would you like to route this to **${persona.slackAlertChannel}**?`;
      triggeredAction = `Strict Fallback Activated · Ready to route to ${persona.slackAlertChannel}`;
    } else {
      replyMarkdown = `No directly matching passages were found in your ${scopedSources.length} indexed source(s). Try adding documentation covering this topic or adjusting your source scope.`;
      triggeredAction = "Low Confidence (< threshold)";
    }
  } else {
    const snippets = selectedChunks
      .slice(0, 3)
      .map((c) => `- **${c.sectionTag}**: ${c.text.slice(0, 260)}${c.text.length > 260 ? "…" : ""}`)
      .join("\n");
    replyMarkdown = `Here is what I found in your indexed Knowledge Base (**${persona.name}**):\n\n${snippets}`;
    triggeredAction =
      confidence < persona.confidenceThreshold
        ? `Confidence ${Math.round(confidence * 100)}% < ${Math.round(
            persona.confidenceThreshold * 100
          )}% threshold -> Escalate to ${persona.slackAlertChannel}`
        : persona.crmSyncEnabled
        ? "Grounded response ready"
        : null;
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
    selectedChunks.reduce((sum, c) => sum + c.tokens, 0);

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
