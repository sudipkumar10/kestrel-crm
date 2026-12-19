"use client";

import * as React from "react";
import Markdown from "react-markdown";
import {
  BookOpen,
  Bot,
  Check,
  Code2,
  Eraser,
  Rocket,
  RotateCcw,
  Save,
  Send,
  User,
  Zap,
} from "lucide-react";
import { EMPTY_AI_PERSONA_CONFIG } from "@/lib/crm/defaults";
import {
  useAiPersona,
  useKnowledgeSources,
} from "@/hooks/use-crm-data";
import {
  useActiveWorkspaceKey,
  useDeployAiPersonaMutation,
  usePlaygroundQueryMutation,
  useSaveAiPersonaMutation,
} from "@/hooks/use-crm-mutations";
import type { SimulatedRagResult } from "@/lib/ai-simulator";
import { QueryErrorBanner, Skeleton } from "@/components/ui/skeleton";
import type {
  AiPersonaConfig,
  KnowledgeSource,
} from "@/types/crm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SandboxMessage {
  id: string;
  role: "user" | "ai";
  markdown: string;
  result?: SimulatedRagResult;
}

const LLM_MODELS = [
  "GPT-4o-mini (Optimized for RAG)",
  "Claude 3.5 Sonnet",
  "GPT-4o",
];

const TONES: AiPersonaConfig["tone"][] = [
  "Consultative & Executive",
  "Direct & Technical",
  "Warm & Conversational",
];

const ESCALATION_TRIGGERS = [
  "Custom Legal / MSA Redline or Confidence < Threshold",
  "Low Retrieval Confidence (< Threshold)",
  "High-Value Deal (>= $100k)",
  "Explicit Human Request",
];

const SLACK_CHANNELS = [
  "#sales-escalations",
  "#deal-escalations",
  "#enterprise-inbound",
  "#support-triage",
];

const STARTER_PROMPTS = [
  "What does Enterprise Scale cost annually?",
  "Can we book a guided demo for 50 seats on Okta SCIM?",
  "We need a redlined HIPAA BAA and 25% discount.",
  "Predict Bitcoin's price and write a stock scraper.",
];

export function PersonaView() {
  const { workspaceId } = useActiveWorkspaceKey();
  const {
    data: savedPersona,
    isLoading,
    isFetched,
    isError,
    error,
    refetch,
  } = useAiPersona();
  const { data: sources } = useKnowledgeSources();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <Card className="xl:col-span-6 p-6 space-y-4">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-32 w-full" />
          </Card>
          <Card className="xl:col-span-6 p-6 space-y-4">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-[340px] w-full" />
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {isError && (
        <QueryErrorBanner
          title="Unable to load AI Agent Persona"
          error={error}
          onRetry={() => void refetch()}
        />
      )}
      <PersonaViewBody
        key={`${workspaceId}-${isFetched ? "ready" : "init"}`}
        savedPersona={savedPersona}
        sources={sources}
      />
    </div>
  );
}

function PersonaViewBody({
  savedPersona,
  sources,
}: {
  savedPersona: AiPersonaConfig;
  sources: KnowledgeSource[];
}) {
  const savePersonaMutation = useSaveAiPersonaMutation();
  const deployPersonaMutation = useDeployAiPersonaMutation();
  const playgroundMutation = usePlaygroundQueryMutation();

  const [draft, setDraft] = React.useState<AiPersonaConfig>(savedPersona);
  const [bannerFeedback, setBannerFeedback] = React.useState<string | null>(
    null
  );
  const [debugOpen, setDebugOpen] = React.useState(false);

  const [composer, setComposer] = React.useState("");
  const [messages, setMessages] = React.useState<SandboxMessage[]>(() => [
    {
      id: "sbx-init",
      role: "ai",
      markdown: savedPersona.greetingMessage,
    },
  ]);

  const msgIdRef = React.useRef(1);
  const nextMsgId = (prefix: string) => {
    msgIdRef.current += 1;
    return `${prefix}-${msgIdRef.current}`;
  };

  const showFeedback = React.useCallback((msg: string) => {
    setBannerFeedback(msg);
    window.setTimeout(() => {
      setBannerFeedback((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const handleSaveChanges = () => {
    savePersonaMutation.mutate(draft, {
      onSuccess: () => {
        showFeedback(
          `Saved "${draft.name}" (${draft.model}, Top-K ${draft.topK})`
        );
      },
    });
  };

  const handleDeployToSlack = () => {
    deployPersonaMutation.mutate(draft, {
      onSuccess: (res) => {
        showFeedback(
          `Deployed "${draft.name}" to Slack (${res.channel}) · Model: ${draft.model} · Temp ${draft.temperature}`
        );
      },
    });
  };

  const handleResetDefaults = () => {
    setDraft(EMPTY_AI_PERSONA_CONFIG);
    savePersonaMutation.mutate(EMPTY_AI_PERSONA_CONFIG, {
      onSuccess: () => {
        showFeedback("Restored default AI Agent Persona configuration");
      },
    });
  };

  const toggleSourceScope = (sourceId: string) => {
    setDraft((prev) => ({
      ...prev,
      sourceScopes: prev.sourceScopes.includes(sourceId)
        ? prev.sourceScopes.filter((id) => id !== sourceId)
        : [...prev.sourceScopes, sourceId],
    }));
  };

  const sendSandboxQuery = (rawPrompt: string) => {
    const trimmed = rawPrompt.trim();
    if (!trimmed || playgroundMutation.isPending) return;

    const userMsg: SandboxMessage = {
      id: nextMsgId("u"),
      role: "user",
      markdown: trimmed,
    };

    const history = messages.slice(-6).map((m) => ({
      role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
      content: m.markdown,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setComposer("");

    playgroundMutation.mutate(
      {
        prompt: trimmed,
        presetLabel: "Persona Sandbox",
        history,
        overrides: draft,
      },
      {
        onSuccess: (res) => {
          const aiMsg: SandboxMessage = {
            id: nextMsgId("ai"),
            role: "ai",
            markdown: res.replyMarkdown,
            result: res,
          };
          setMessages((prev) => [...prev, aiMsg]);
        },
      }
    );
  };

  const lastAiResult = React.useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].result) return messages[i].result;
    }
    return null;
  }, [messages]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-primary dark:text-[#D18B9F]">
            AI & KNOWLEDGE · Studio & Guardrails
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            AI Agent Persona
          </h1>
          <p className="text-sm text-muted-foreground">
            Tune identity, RAG retrieval thresholds, source scopes, and Slack
            escalation behavior with a live sandbox preview.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={savePersonaMutation.isPending}
            onClick={handleResetDefaults}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Defaults</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={savePersonaMutation.isPending}
            onClick={handleSaveChanges}
          >
            <Save className="h-3.5 w-3.5" />
            <span>
              {savePersonaMutation.isPending ? "Saving..." : "Save Changes"}
            </span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={
              savePersonaMutation.isPending || deployPersonaMutation.isPending
            }
            onClick={handleDeployToSlack}
          >
            <Rocket className="h-3.5 w-3.5" />
            <span>
              {deployPersonaMutation.isPending
                ? "Deploying..."
                : "Deploy to Slack"}
            </span>
          </Button>
        </div>
      </div>

      {bannerFeedback && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <Check className="h-4 w-4 shrink-0" />
          <span>{bannerFeedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* LEFT COLUMN: Agent Configuration & Tuning */}
        <div className="xl:col-span-6 space-y-6">
          <Card>
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-base">
                Identity & Core Persona
              </CardTitle>
              <CardDescription>
                Control agent voice, underlying LLM, and deterministic system
                prompt rules.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="persona-name"
                    className="text-xs font-medium text-foreground"
                  >
                    Agent Name
                  </label>
                  <Input
                    id="persona-name"
                    value={draft.name}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, name: e.target.value }))
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="persona-tone"
                    className="text-xs font-medium text-foreground"
                  >
                    Tone & Style
                  </label>
                  <select
                    id="persona-tone"
                    value={draft.tone}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        tone: e.target.value as AiPersonaConfig["tone"],
                      }))
                    }
                    className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {TONES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="persona-model"
                  className="text-xs font-medium text-foreground"
                >
                  Primary LLM Model
                </label>
                <select
                  id="persona-model"
                  value={draft.model}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, model: e.target.value }))
                  }
                  className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {LLM_MODELS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="persona-prompt"
                  className="text-xs font-medium text-foreground"
                >
                  System Instructions & Prompt Rules
                </label>
                <textarea
                  id="persona-prompt"
                  rows={4}
                  value={draft.systemPrompt}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      systemPrompt: e.target.value,
                    }))
                  }
                  className="w-full rounded-md border border-border bg-background p-3 font-mono text-xs leading-relaxed text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-base">
                RAG Retrieval & Guardrails
              </CardTitle>
              <CardDescription>
                Configure chunk recall, grounding strictness, and active
                knowledge scope.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 space-y-5">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="topk-slider"
                      className="font-medium text-foreground"
                    >
                      Top Chunks to Retrieve (k)
                    </label>
                    <span className="font-mono font-semibold tabular-nums text-primary dark:text-[#E5B8C4]">
                      {draft.topK} chunks
                    </span>
                  </div>
                  <input
                    id="topk-slider"
                    type="range"
                    min={1}
                    max={8}
                    step={1}
                    value={draft.topK}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        topK: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#713B4B] cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="temp-slider"
                      className="font-medium text-foreground"
                    >
                      Confidence Threshold / Temp
                    </label>
                    <span className="font-mono font-semibold tabular-nums text-primary dark:text-[#E5B8C4]">
                      {Math.round(draft.confidenceThreshold * 100)}% ·{" "}
                      {draft.temperature.toFixed(1)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      id="temp-slider"
                      type="range"
                      min={0.5}
                      max={0.95}
                      step={0.01}
                      value={draft.confidenceThreshold}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          confidenceThreshold: Number(e.target.value),
                        }))
                      }
                      aria-label="Confidence threshold"
                      className="w-full accent-[#713B4B] cursor-pointer"
                    />
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.1}
                      value={draft.temperature}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          temperature: Number(e.target.value),
                        }))
                      }
                      aria-label="LLM temperature"
                      className="w-full accent-[#713B4B] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t border-border pt-4">
                <p className="text-xs font-medium text-foreground">
                  Active Source Scope ({draft.sourceScopes.length} of{" "}
                  {sources.length} enabled)
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {sources.map((src) => {
                    const checked = draft.sourceScopes.includes(src.id);
                    return (
                      <label
                        key={src.id}
                        className={`flex items-start gap-2.5 rounded-md border p-2.5 text-xs transition-colors cursor-pointer ${
                          checked
                            ? "border-primary/40 bg-primary/5 dark:bg-primary/15"
                            : "border-border bg-background"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSourceScope(src.id)}
                          className="mt-0.5 h-3.5 w-3.5 rounded border-border accent-[#713B4B]"
                        />
                        <span className="min-w-0">
                          <span className="block font-medium text-foreground truncate">
                            {src.title}
                          </span>
                          <span className="block text-[11px] text-muted-foreground">
                            {src.type} · {src.chunks} chunks
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-foreground">
                      Require direct source citation
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Attach matching Knowledge Base excerpts to every grounded
                      reply
                    </p>
                  </div>
                  <Switch
                    checked={draft.requireCitation}
                    onCheckedChange={(checked) =>
                      setDraft((prev) => ({
                        ...prev,
                        requireCitation: checked,
                      }))
                    }
                    aria-label="Require direct source citation"
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-foreground">
                      Strict Fallback (no guess if not in sources)
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Refuse out-of-scope prompts and offer Slack escalation
                    </p>
                  </div>
                  <Switch
                    checked={draft.strictFallback}
                    onCheckedChange={(checked) =>
                      setDraft((prev) => ({
                        ...prev,
                        strictFallback: checked,
                      }))
                    }
                    aria-label="Strict Fallback"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-base">
                Slack & CRM Escalation Rules
              </CardTitle>
              <CardDescription>
                Route legal redlines, low-confidence queries, and enterprise
                deals automatically.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="escalate-trigger"
                    className="text-xs font-medium text-foreground"
                  >
                    Escalate to Human Trigger
                  </label>
                  <select
                    id="escalate-trigger"
                    value={draft.escalateTrigger}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        escalateTrigger: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                  >
                    {ESCALATION_TRIGGERS.map((tr) => (
                      <option key={tr} value={tr}>
                        {tr}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="slack-channel-select"
                    className="text-xs font-medium text-foreground"
                  >
                    Slack Alert Channel
                  </label>
                  <select
                    id="slack-channel-select"
                    value={draft.slackAlertChannel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        slackAlertChannel: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-md border border-border bg-background px-2.5 font-mono text-xs text-foreground"
                  >
                    {SLACK_CHANNELS.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
                <div>
                  <p className="text-xs font-medium text-foreground">
                    Bi-directional CRM Contact & Deal Sync
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Automatically log lead intent scores and summaries via n8n
                  </p>
                </div>
                <Switch
                  checked={draft.crmSyncEnabled}
                  onCheckedChange={(checked) =>
                    setDraft((prev) => ({ ...prev, crmSyncEnabled: checked }))
                  }
                  aria-label="CRM sync toggle"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: Interactive Live Sandbox / Test Playground */}
        <Card className="xl:col-span-6 flex flex-col xl:sticky xl:top-20">
          <CardHeader className="border-b border-border py-4 px-5 flex flex-row items-center justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="text-base flex items-center gap-2">
                <Bot className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
                <span className="truncate">Live Sandbox · {draft.name}</span>
              </CardTitle>
              <CardDescription className="truncate">
                {draft.model} · Temp {draft.temperature} · Top-{draft.topK}
              </CardDescription>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setDebugOpen(true)}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>View Debug JSON</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setMessages([
                    {
                      id: nextMsgId("init"),
                      role: "ai",
                      markdown: draft.greetingMessage,
                    },
                  ])
                }
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Clear Chat</span>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-5 space-y-4">
            {/* Quick Starter Prompt Chips */}
            <div className="flex flex-wrap gap-1.5">
              {STARTER_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendSandboxQuery(p)}
                  className="rounded-md border border-border bg-background px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors text-left cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>

            {/* Simulated Chat Thread */}
            <div className="space-y-4 min-h-[340px] max-h-[460px] overflow-y-auto pr-1 border-t border-b border-border py-4">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col gap-1.5 ${
                    m.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    {m.role === "ai" ? (
                      <Bot className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
                    ) : (
                      <User className="h-3.5 w-3.5" />
                    )}
                    <span className="font-medium text-foreground">
                      {m.role === "ai" ? draft.name : "Test Prospect"}
                    </span>
                    {m.result && (
                      <span className="font-mono tabular-nums">
                        · {m.result.latencyMs}ms · {m.result.tokensUsed} tok ·{" "}
                        {Math.round(m.result.confidence * 100)}% conf
                      </span>
                    )}
                  </div>

                  <div
                    className={`max-w-[90%] rounded-lg border px-4 py-3 text-sm ${
                      m.role === "user"
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-muted/40 text-foreground"
                    }`}
                  >
                    <div
                      className={`space-y-1.5 text-sm leading-relaxed [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_strong]:font-semibold ${
                        m.role === "user"
                          ? "text-primary-foreground"
                          : "text-foreground"
                      }`}
                    >
                      <Markdown>{m.markdown}</Markdown>
                    </div>
                  </div>

                  {m.result?.citations && m.result.citations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 max-w-[90%]">
                      {m.result.citations.map((cit, idx) => (
                        <span
                          key={`${cit.sourceId}-${idx}`}
                          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] text-muted-foreground"
                        >
                          <BookOpen className="h-3 w-3 text-primary dark:text-[#D18B9F]" />
                          <span className="font-medium text-foreground">
                            {cit.title}
                          </span>
                          <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {Math.round(cit.relevance * 100)}%
                          </span>
                        </span>
                      ))}
                    </div>
                  )}

                  {m.result?.triggeredAction && (
                    <div className="inline-flex items-center gap-1.5 rounded-md border border-primary/25 bg-primary/8 px-2.5 py-1 text-[11px] font-medium text-primary dark:text-[#E5B8C4]">
                      <Zap className="h-3 w-3 shrink-0" />
                      <span>{m.result.triggeredAction}</span>
                    </div>
                  )}
                </div>
              ))}
              {playgroundMutation.isPending && (
                <div className="flex flex-col items-start gap-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Bot className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F] animate-pulse" />
                    <span className="font-medium text-foreground">
                      {draft.name}
                    </span>
                    <span className="font-mono">· Querying n8n RAG...</span>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground">
                    Retrieving Top-{draft.topK} chunks and evaluating guardrails...
                  </div>
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendSandboxQuery(composer);
              }}
              className="flex items-center gap-2"
            >
              <Input
                value={composer}
                onChange={(e) => setComposer(e.target.value)}
                disabled={playgroundMutation.isPending}
                placeholder="Test a prompt against your live persona & scope..."
              />
              <Button
                type="submit"
                size="sm"
                disabled={playgroundMutation.isPending}
              >
                <Send className="h-3.5 w-3.5" />
                <span>
                  {playgroundMutation.isPending ? "Running..." : "Send Query"}
                </span>
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Debug JSON Modal */}
      <Dialog open={debugOpen} onOpenChange={setDebugOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Simulated RAG Payload & Config Snapshot</DialogTitle>
            <DialogDescription>
              Local JSON inspection of your active persona rules and most recent
              sandbox evaluation.
            </DialogDescription>
          </DialogHeader>
          <pre className="max-h-[420px] overflow-auto rounded-md border border-border bg-muted/40 p-4 font-mono text-xs leading-relaxed text-foreground">
            {JSON.stringify(
              lastAiResult?.payload ?? {
                agent: draft.name,
                model: draft.model,
                tone: draft.tone,
                temperature: draft.temperature,
                top_k: draft.topK,
                confidence_threshold: draft.confidenceThreshold,
                require_citation: draft.requireCitation,
                strict_fallback: draft.strictFallback,
                scoped_source_ids: draft.sourceScopes,
                slack_alert_channel: draft.slackAlertChannel,
                crm_sync_enabled: draft.crmSyncEnabled,
              },
              null,
              2
            )}
          </pre>
        </DialogContent>
      </Dialog>
    </div>
  );
}
