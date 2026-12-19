"use client";

import * as React from "react";
import Link from "next/link";
import Markdown from "react-markdown";
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  Code2,
  Eraser,
  Layers,
  Play,
  Send,
  Sliders,
  User,
  Zap,
} from "lucide-react";
import {
  useAiPersona,
  useKnowledgeChunks,
  useKnowledgeSources,
  usePlaygroundPresets,
} from "@/hooks/use-crm-data";
import {
  useActiveWorkspaceKey,
  usePlaygroundQueryMutation,
} from "@/hooks/use-crm-mutations";
import { useUiStore } from "@/stores/ui-store";
import { simulateRagTurn, type SimulatedRagResult } from "@/lib/ai-simulator";
import { QueryErrorBanner, Skeleton } from "@/components/ui/skeleton";
import type {
  AiPersonaConfig,
  KnowledgeChunkPreview,
  KnowledgeSource,
  PlaygroundPreset,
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

interface PlaygroundMessage {
  id: string;
  role: "user" | "ai";
  markdown: string;
  presetLabel?: string;
  result?: SimulatedRagResult;
  mode?: "live_n8n" | "simulation";
  signed?: boolean;
}

const MODELS = [
  "gemini-helium",
  "gemini-3.5-flash-lite",
  "GPT-4o-mini (Optimized for RAG)",
  "Claude 3.5 Sonnet",
  "GPT-4o",
];

type InspectorTab = "chunks" | "payload" | "compare";

export function PlaygroundView() {
  const { workspaceId } = useActiveWorkspaceKey();
  const {
    data: savedPersona,
    isLoading: loadingPersona,
    isFetched,
    isError: personaError,
    error: personaErrObj,
    refetch: refetchPersona,
  } = useAiPersona();
  const {
    data: sources,
    isLoading: loadingSources,
    isError: sourcesError,
    error: sourcesErrObj,
    refetch: refetchSources,
  } = useKnowledgeSources();
  const { data: chunksBySource } = useKnowledgeChunks();
  const { data: presets } = usePlaygroundPresets();

  if (loadingPersona || loadingSources) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-8 w-56" />
        </div>
        <Skeleton className="h-28 w-full" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="lg:col-span-7 h-[460px] w-full" />
          <Skeleton className="lg:col-span-5 h-[460px] w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {(personaError || sourcesError) && (
        <QueryErrorBanner
          title="Unable to load live Playground diagnostics"
          error={personaErrObj ?? sourcesErrObj}
          onRetry={() => {
            void refetchPersona();
            void refetchSources();
          }}
        />
      )}
      <PlaygroundViewBody
        key={`${workspaceId}-${isFetched ? "ready" : "init"}`}
        savedPersona={savedPersona}
        sources={sources}
        chunksBySource={chunksBySource}
        presets={presets}
      />
    </div>
  );
}

function PlaygroundViewBody({
  savedPersona,
  sources,
  chunksBySource,
  presets,
}: {
  savedPersona: AiPersonaConfig;
  sources: KnowledgeSource[];
  chunksBySource: Record<string, KnowledgeChunkPreview[]>;
  presets: PlaygroundPreset[];
}) {

  const playgroundMutation = usePlaygroundQueryMutation();
  const playgroundPresetId = useUiStore((s) => s.playgroundPresetId);
  const setPlaygroundPresetId = useUiStore((s) => s.setPlaygroundPresetId);
  const debugView = useUiStore((s) => s.playgroundDebugView);
  const setDebugView = useUiStore((s) => s.setPlaygroundDebugView);
  const activeScopes = useUiStore((s) => s.activeSourceScopeFilters);
  const toggleScope = useUiStore((s) => s.toggleSourceScopeFilter);

  const [localModel, setLocalModel] = React.useState(savedPersona.model);
  const [localTemp, setLocalTemp] = React.useState(savedPersona.temperature);
  const [localTopK, setLocalTopK] = React.useState(savedPersona.topK);
  const [localStrictFallback, setLocalStrictFallback] = React.useState(
    savedPersona.strictFallback
  );
  const [localSystemPrompt, setLocalSystemPrompt] = React.useState(
    savedPersona.systemPrompt
  );
  const [showTuningBar, setShowTuningBar] = React.useState(false);
  const [inspectorTab, setInspectorTab] =
    React.useState<InspectorTab>("chunks");

  const effectivePersona = React.useMemo<AiPersonaConfig>(
    () => ({
      ...savedPersona,
      model: localModel,
      temperature: localTemp,
      topK: localTopK,
      strictFallback: localStrictFallback,
      systemPrompt: localSystemPrompt,
      sourceScopes: activeScopes,
    }),
    [
      savedPersona,
      localModel,
      localTemp,
      localTopK,
      localStrictFallback,
      localSystemPrompt,
      activeScopes,
    ]
  );

  const initialSim = React.useMemo(
    () =>
      simulateRagTurn({
        prompt: presets[0]?.prompt ?? "Pricing inquiry",
        persona: savedPersona,
        sources,
        activeScopes: savedPersona.sourceScopes,
        chunksBySource,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [messages, setMessages] = React.useState<PlaygroundMessage[]>(() => [
    {
      id: "pg-init-u",
      role: "user",
      presetLabel: presets[0]?.label,
      markdown: presets[0]?.prompt ?? "",
    },
    {
      id: "pg-init-ai",
      role: "ai",
      markdown: initialSim.replyMarkdown,
      result: initialSim,
      mode: "simulation",
      signed: false,
    },
  ]);

  const [input, setInput] = React.useState("");
  const msgCounterRef = React.useRef(10);
  const nextId = (prefix: string) => {
    msgCounterRef.current += 1;
    return `${prefix}-${msgCounterRef.current}`;
  };

  const runPrompt = (promptText: string, presetLabel?: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || playgroundMutation.isPending) return;

    const history = messages.slice(-6).map((m) => ({
      role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
      content: m.markdown,
    }));

    setMessages((prev) => [
      ...prev,
      {
        id: nextId("u"),
        role: "user",
        presetLabel,
        markdown: trimmed,
      },
    ]);
    setInput("");

    playgroundMutation.mutate(
      {
        prompt: trimmed,
        presetLabel,
        history,
        overrides: effectivePersona,
      },
      {
        onSuccess: (res) => {
          setMessages((prev) => [
            ...prev,
            {
              id: nextId("ai"),
              role: "ai",
              markdown: res.replyMarkdown,
              result: res,
              mode: res.mode,
              signed: res.signed,
            },
          ]);
        },
      }
    );
  };

  const handleSelectPreset = (presetId: string) => {
    setPlaygroundPresetId(presetId);
    const preset = presets.find((p) => p.id === presetId);
    if (preset) {
      runPrompt(preset.prompt, preset.label);
    }
  };

  let latestMeta: {
    result: SimulatedRagResult;
    mode: "live_n8n" | "simulation";
    signed: boolean;
  } = { result: initialSim, mode: "simulation", signed: false };
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (m?.result) {
      latestMeta = {
        result: m.result,
        mode: m.mode ?? "simulation",
        signed: Boolean(m.signed),
      };
      break;
    }
  }
  const latestResult = latestMeta.result;

  const modelOptions = React.useMemo(() => {
    if (savedPersona.model && !MODELS.includes(savedPersona.model)) {
      return [savedPersona.model, ...MODELS];
    }
    return MODELS;
  }, [savedPersona.model]);

  const presetComparison = React.useMemo(
    () =>
      presets.map((p) => ({
        preset: p,
        eval: simulateRagTurn({
          prompt: p.prompt,
          persona: effectivePersona,
          sources,
          activeScopes,
          chunksBySource,
        }),
      })),
    [presets, effectivePersona, sources, activeScopes, chunksBySource]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-primary dark:text-[#D18B9F]">
            AI & KNOWLEDGE · Interactive Diagnostics
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Test Playground
          </h1>
          <p className="text-sm text-muted-foreground">
            Test scenario presets, inspect retrieved vector chunks, and verify
            n8n/Slack escalation payloads locally.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant={showTuningBar ? "default" : "outline"}
            size="sm"
            onClick={() => setShowTuningBar((v) => !v)}
          >
            <Sliders className="h-3.5 w-3.5" />
            <span>{showTuningBar ? "Hide Tuning" : "Tune Parameters"}</span>
          </Button>
          <Button
            type="button"
            variant={debugView ? "default" : "outline"}
            size="sm"
            onClick={() => {
              const next = !debugView;
              setDebugView(next);
              setInspectorTab(next ? "payload" : "chunks");
            }}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>Payload Debug</span>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/ai/persona">
              <span>Persona Studio</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Scenario Presets & Active Scope Control Bar */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-foreground">
                Scenario Presets
              </p>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((preset) => {
                  const active = playgroundPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-foreground hover:bg-muted"
                      }`}
                    >
                      <Play className="h-3 w-3" />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={localModel}
                onChange={(e) => setLocalModel(e.target.value)}
                aria-label="Playground LLM model"
                className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
              >
                {modelOptions.map((m) => (
                  <option key={m} value={m}>
                    {m === "gemini-helium"
                      ? "gemini-helium (Free Tier)"
                      : m === "gemini-3.5-flash-lite"
                      ? "gemini-3.5-flash-lite (Free Tier)"
                      : m}
                  </option>
                ))}
              </select>

              <span className="rounded-md border border-border bg-muted/40 px-2.5 py-1 font-mono text-xs tabular-nums text-foreground">
                Top-{localTopK} · Temp {localTemp.toFixed(1)}
              </span>
            </div>
          </div>

          {/* Source Scope Chips */}
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <span className="text-[11px] font-medium text-muted-foreground">
              Source Scope:
            </span>
            {sources.map((src) => {
              const enabled = activeScopes.includes(src.id);
              return (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => toggleScope(src.id)}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    enabled
                      ? "border-primary/40 bg-primary/10 text-primary dark:text-[#E5B8C4]"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {src.title}
                </button>
              );
            })}
          </div>

          {showTuningBar && (
            <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 md:grid-cols-12 items-start">
              <div className="md:col-span-3 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Temperature</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {localTemp.toFixed(1)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={localTemp}
                  onChange={(e) => setLocalTemp(Number(e.target.value))}
                  aria-label="Sandbox temperature"
                  className="w-full accent-[#713B4B] cursor-pointer"
                />
              </div>

              <div className="md:col-span-3 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Top-K Chunks</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {localTopK}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={1}
                  value={localTopK}
                  onChange={(e) => setLocalTopK(Number(e.target.value))}
                  aria-label="Sandbox Top-K"
                  className="w-full accent-[#713B4B] cursor-pointer"
                />
              </div>

              <div className="md:col-span-2 flex items-center justify-between md:flex-col md:items-start gap-2 pt-1">
                <span className="text-xs text-muted-foreground">
                  Strict Fallback
                </span>
                <Switch
                  checked={localStrictFallback}
                  onCheckedChange={setLocalStrictFallback}
                  aria-label="Sandbox strict fallback"
                />
              </div>

              <div className="md:col-span-4 space-y-1">
                <label className="text-xs text-muted-foreground">
                  Local System Prompt Override
                </label>
                <Input
                  value={localSystemPrompt}
                  onChange={(e) => setLocalSystemPrompt(e.target.value)}
                  className="h-8 font-mono text-xs"
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Split: Transcript Left + Diagnostic Inspector Right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <Card className="lg:col-span-7 flex flex-col">
          <CardHeader className="border-b border-border py-4 px-5 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">
                {effectivePersona.name} · Live Transcript
              </CardTitle>
              <CardDescription>
                Grounded against {activeScopes.length} scoped Knowledge Base
                sources
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setMessages([])}
            >
              <Eraser className="h-3.5 w-3.5" />
              <span>Clear</span>
            </Button>
          </CardHeader>

          <CardContent className="p-5 space-y-4">
            <div className="space-y-4 min-h-[340px] max-h-[480px] overflow-y-auto pr-1">
              {messages.length > 0 ? (
                messages.map((m) => (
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
                        {m.role === "ai"
                          ? effectivePersona.name
                          : m.presetLabel
                          ? `Preset: ${m.presetLabel}`
                          : "Test User"}
                      </span>
                      {m.result && (
                        <>
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                              m.mode === "live_n8n"
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                            }`}
                          >
                            {m.mode === "live_n8n"
                              ? m.signed
                                ? "Live n8n · Signed"
                                : "Live n8n"
                              : "Simulation"}
                          </span>
                          <span className="font-mono tabular-nums">
                            · {m.result.latencyMs}ms ·{" "}
                            {Math.round(m.result.confidence * 100)}% conf
                          </span>
                        </>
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
                ))
              ) : (
                <div className="flex h-48 items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground">
                  Select a scenario preset above or send a custom prompt to
                  inspect RAG retrieval.
                </div>
              )}
              {playgroundMutation.isPending && (
                <div className="flex flex-col items-start gap-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Bot className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F] animate-pulse" />
                    <span className="font-medium text-foreground">
                      {effectivePersona.name}
                    </span>
                    <span className="font-mono">· Dispatching via n8n RAG gateway...</span>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground">
                    Fetching live agent config & retrieving Top-{localTopK} vector chunks...
                  </div>
                </div>
              )}
              {playgroundMutation.isError && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
                  <span className="font-semibold">Live RAG query failed: </span>
                  {playgroundMutation.error instanceof Error
                    ? playgroundMutation.error.message
                    : "Unable to complete request."}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runPrompt(input);
              }}
              className="flex items-center gap-2 border-t border-border pt-4"
            >
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={playgroundMutation.isPending}
                placeholder="Ask a sales, security, pricing, or out-of-scope question..."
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

        {/* RIGHT INSPECTOR */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-border py-3.5 px-5 space-y-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">
                Retrieval & Payload Inspector
              </CardTitle>
              <div className="flex items-center gap-1.5">
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${
                    latestMeta.mode === "live_n8n"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  }`}
                >
                  {latestMeta.mode === "live_n8n" ? "Live n8n" : "Simulation"}
                </span>
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                    latestResult.confidence >=
                    effectivePersona.confidenceThreshold
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  }`}
                >
                  {Math.round(latestResult.confidence * 100)}% Confidence
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-1 w-fit">
              <button
                type="button"
                onClick={() => setInspectorTab("chunks")}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  inspectorTab === "chunks"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Chunks ({latestResult.retrievedChunks.length})
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab("payload")}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  inspectorTab === "payload"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                n8n / Slack Payload
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab("compare")}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  inspectorTab === "compare"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Compare Presets
              </button>
            </div>
          </CardHeader>

          <CardContent className="p-5 space-y-4">
            {/* Compact telemetry strip */}
            <div className="grid grid-cols-3 gap-2 rounded-md border border-border bg-muted/30 p-3 text-xs">
              <div>
                <p className="text-[11px] text-muted-foreground">Latency</p>
                <p className="font-mono font-semibold tabular-nums text-foreground">
                  {latestResult.latencyMs} ms
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Tokens</p>
                <p className="font-mono font-semibold tabular-nums text-foreground">
                  {latestResult.tokensUsed}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Threshold</p>
                <p className="font-mono font-semibold tabular-nums text-foreground">
                  {Math.round(effectivePersona.confidenceThreshold * 100)}%
                </p>
              </div>
            </div>

            {inspectorTab === "chunks" && (
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {latestResult.retrievedChunks.length > 0 ? (
                  latestResult.retrievedChunks.map((chk) => {
                    const src = sources.find((s) => s.id === chk.sourceId);
                    return (
                      <div
                        key={chk.id}
                        className="rounded-md border border-border bg-background p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1 font-medium text-primary dark:text-[#E5B8C4] truncate">
                            <Layers className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {src?.title ?? chk.sourceId}
                            </span>
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
                            {Math.round(chk.similarity * 100)}% match
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-foreground">
                          {chk.text}
                        </p>
                        <p className="font-mono text-[10px] text-muted-foreground">
                          Chunk #{chk.chunkIndex} · {chk.sectionTag} ·{" "}
                          {chk.tokens} tokens
                        </p>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-md border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    No vector chunks met the retrieval match for this prompt.
                    Strict fallback guardrail is active.
                  </div>
                )}
              </div>
            )}

            {inspectorTab === "payload" && (
              <pre className="max-h-[420px] overflow-auto rounded-md border border-border bg-muted/40 p-3.5 font-mono text-[11px] leading-relaxed text-foreground">
                {JSON.stringify(latestResult.payload, null, 2)}
              </pre>
            )}

            {inspectorTab === "compare" && (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {presetComparison.map(({ preset, eval: ev }) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className="w-full rounded-md border border-border bg-background p-3 text-left hover:border-primary/40 transition-colors cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {preset.label}
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-primary dark:text-[#E5B8C4]">
                        {Math.round(ev.confidence * 100)}% conf ·{" "}
                        {ev.citations.length} cites
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {ev.triggeredAction ?? "Standard grounded reply"}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
