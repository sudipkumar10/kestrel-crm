"use client";

import * as React from "react";
import { flexRender } from "@tanstack/react-table";
import {
  useLegacyTable,
  getCoreRowModel,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";
import {
  Activity,
  Bot,
  Building2,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Monitor,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  Trash2,
  Webhook,
  X,
} from "lucide-react";
import { useApiKeys, useWorkspaceSettings } from "@/hooks/use-crm-data";
import {
  useActiveWorkspaceKey,
  useRevokeApiKeyMutation,
  useSaveWorkspaceSettingsMutation,
  useTestN8nWebhookMutation,
} from "@/hooks/use-crm-mutations";
import { toast } from "@/stores/toast-store";
import { useUiStore } from "@/stores/ui-store";
import type {
  ThemePreference,
  WorkspaceApiKey,
  WorkspaceSettings,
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
import {
  QueryErrorBanner,
  Skeleton,
  TableRowsSkeleton,
} from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { GenerateApiKeyModal } from "./generate-key-modal";

const TIMEZONES = [
  "America/Los_Angeles (UTC-08:00)",
  "America/New_York (UTC-05:00)",
  "Europe/London (UTC+00:00)",
  "Europe/Berlin (UTC+01:00)",
  "Asia/Tokyo (UTC+09:00)",
];

const AGENT_TONES: WorkspaceSettings["aiDefaultTone"][] = [
  "Consultative & Executive",
  "Direct & Technical",
  "Warm & Conversational",
];

const MODELS_BY_PROVIDER: Record<WorkspaceSettings["llmProvider"], string[]> = {
  OpenAI: [
    "GPT-4o-mini (Optimized for RAG)",
    "GPT-4o (Enterprise Reasoning)",
    "o3-mini (Structured Qualification)",
  ],
  Anthropic: [
    "Claude 3.7 Sonnet (Nuanced Sales & Legal)",
    "Claude 3.5 Haiku (Low-Latency Support)",
  ],
  "Google Gemini": [
    "Gemini 2.5 Flash (High-Throughput RAG)",
    "Gemini 2.5 Pro (Complex Policy Synthesis)",
  ],
};

export function SettingsView() {
  const { workspaceId } = useActiveWorkspaceKey();
  const settingsQuery = useWorkspaceSettings();
  const apiKeysQuery = useApiKeys();

  const isLoading = settingsQuery.isLoading || apiKeysQuery.isLoading;
  const isError = settingsQuery.isError || apiKeysQuery.isError;
  const isReady = settingsQuery.isFetched && apiKeysQuery.isFetched;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-primary dark:text-[#D18B9F]">
            ADMIN · Workspace Configuration
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage workspace defaults, Light/Dark/System appearance, security
            keys, BYOK LLM providers, and n8n webhooks.
          </p>
        </div>
      </div>

      {isError && (
        <QueryErrorBanner
          title="Unable to load workspace settings"
          error={settingsQuery.error ?? apiKeysQuery.error}
          onRetry={() => {
            void settingsQuery.refetch();
            void apiKeysQuery.refetch();
          }}
        />
      )}

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-9 w-96 max-w-full" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardContent className="p-5 space-y-4">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
            <Card className="lg:col-span-5">
              <CardContent className="p-5 space-y-4">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-12 w-full" />
                <TableRowsSkeleton rows={2} cols={2} />
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <SettingsViewBody
          key={`${workspaceId}-${isReady ? "ready" : "init"}`}
          settings={settingsQuery.data}
          apiKeys={apiKeysQuery.data}
        />
      )}
    </div>
  );
}

function SettingsViewBody({
  settings,
  apiKeys,
}: {
  settings: WorkspaceSettings;
  apiKeys: WorkspaceApiKey[];
}) {
  const saveSettingsMutation = useSaveWorkspaceSettingsMutation();
  const revokeApiKeyMutation = useRevokeApiKeyMutation();
  const testWebhookMutation = useTestN8nWebhookMutation();

  const themePreference = useUiStore((s) => s.themePreference);
  const setThemePreference = useUiStore((s) => s.setThemePreference);
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useUiStore((s) => s.setSidebarCollapsed);
  const setApiKeyModalOpen = useUiStore((s) => s.setApiKeyModalOpen);

  const [activeTab, setActiveTab] = React.useState("workspace");
  const timersRef = React.useRef<number[]>([]);

  // Workspace Info local form state
  const [workspaceName, setWorkspaceName] = React.useState(
    settings.workspaceName
  );
  const [industryVertical, setIndustryVertical] = React.useState(
    settings.industryVertical
  );
  const [timezone, setTimezone] = React.useState(settings.timezone);
  const [aiDefaultTone, setAiDefaultTone] = React.useState(
    settings.aiDefaultTone
  );
  const [autoSyncDailyViaN8n, setAutoSyncDailyViaN8n] = React.useState(
    settings.autoSyncDailyViaN8n
  );
  const [piiRedactionEnabled, setPiiRedactionEnabled] = React.useState(
    settings.piiRedactionEnabled
  );
  const [autoCrmSyncEnabled, setAutoCrmSyncEnabled] = React.useState(
    settings.autoCrmSyncEnabled
  );

  // Security & API Keys local state
  const [require2fa, setRequire2fa] = React.useState(
    settings.require2faForAdmins
  );
  const [sessionTimeout, setSessionTimeout] = React.useState(
    settings.sessionTimeoutMinutes
  );
  const [revealedKeyIds, setRevealedKeyIds] = React.useState<string[]>([]);
  const [copiedKeyId, setCopiedKeyId] = React.useState<string | null>(null);
  const [justCreatedKey, setJustCreatedKey] =
    React.useState<WorkspaceApiKey | null>(null);

  // LLM & BYOK state
  const [llmProvider, setLlmProvider] = React.useState(settings.llmProvider);
  const [defaultModel, setDefaultModel] = React.useState(settings.defaultModel);
  const [byokOpenAiKey, setByokOpenAiKey] = React.useState(
    settings.byokOpenAiKey
  );
  const [byokAnthropicKey, setByokAnthropicKey] = React.useState(
    settings.byokAnthropicKey
  );
  const [showOpenAiKey, setShowOpenAiKey] = React.useState(false);
  const [showAnthropicKey, setShowAnthropicKey] = React.useState(false);

  // n8n & Integration Settings state
  const [n8nBaseUrl, setN8nBaseUrl] = React.useState(settings.n8nBaseUrl);
  const [n8nIngestionUrl, setN8nIngestionUrl] = React.useState(
    settings.n8nIngestionWebhookUrl
  );
  const [n8nChatUrl, setN8nChatUrl] = React.useState(
    settings.n8nChatWebhookUrl
  );
  const [n8nResyncUrl, setN8nResyncUrl] = React.useState(
    settings.n8nResyncWebhookUrl
  );
  const [webhookTestStatus, setWebhookTestStatus] = React.useState<
    "idle" | "testing" | "ok" | "simulation" | "error"
  >("idle");
  const [webhookLatencyMs, setWebhookLatencyMs] = React.useState<number>(118);
  const [webhookTestMessage, setWebhookTestMessage] = React.useState<
    string | null
  >(null);
  const [webhookTestTargetUrl, setWebhookTestTargetUrl] = React.useState<
    string | null
  >(null);

  React.useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const buildMergedSettings = React.useCallback((): WorkspaceSettings => {
    return {
      ...settings,
      workspaceName: workspaceName.trim() || settings.workspaceName,
      industryVertical: industryVertical.trim() || settings.industryVertical,
      timezone,
      aiDefaultTone,
      autoSyncDailyViaN8n,
      piiRedactionEnabled,
      autoCrmSyncEnabled,
      require2faForAdmins: require2fa,
      sessionTimeoutMinutes: sessionTimeout,
      llmProvider,
      defaultModel,
      byokOpenAiKey,
      byokAnthropicKey,
      n8nBaseUrl: n8nBaseUrl.trim(),
      n8nIngestionWebhookUrl: n8nIngestionUrl.trim(),
      n8nChatWebhookUrl: n8nChatUrl.trim(),
      n8nResyncWebhookUrl: n8nResyncUrl.trim(),
    };
  }, [
    aiDefaultTone,
    autoCrmSyncEnabled,
    autoSyncDailyViaN8n,
    byokAnthropicKey,
    byokOpenAiKey,
    defaultModel,
    industryVertical,
    llmProvider,
    n8nBaseUrl,
    n8nChatUrl,
    n8nIngestionUrl,
    n8nResyncUrl,
    piiRedactionEnabled,
    require2fa,
    sessionTimeout,
    settings,
    timezone,
    workspaceName,
  ]);

  const handleSaveWorkspaceInfo = (e: React.FormEvent) => {
    e.preventDefault();
    saveSettingsMutation.mutate({
      nextSettings: buildMergedSettings(),
      themePreference,
    });
  };

  const handleSaveSecurity = () => {
    saveSettingsMutation.mutate({
      nextSettings: buildMergedSettings(),
      themePreference,
    });
  };

  const handleSaveLlmConfig = (e: React.FormEvent) => {
    e.preventDefault();
    saveSettingsMutation.mutate({
      nextSettings: buildMergedSettings(),
      themePreference,
    });
  };

  const handleSaveN8nSettings = (e: React.FormEvent) => {
    e.preventDefault();
    saveSettingsMutation.mutate({
      nextSettings: buildMergedSettings(),
      themePreference,
    });
  };

  const handleTestWebhookConnection = () => {
    setWebhookTestStatus("testing");
    setWebhookTestMessage(null);
    setWebhookTestTargetUrl(null);
    testWebhookMutation.mutate(
      {
        endpointName: "Admin Settings n8n Gateway",
        triggerSource: "Admin Settings · Connection Test",
        payload: {
          event: "kestrel.settings.ping",
          n8n_base_url: n8nBaseUrl.trim() || null,
        },
      },
      {
        onSuccess: (res) => {
          const latency = res.duration_ms ?? 95;
          setWebhookLatencyMs(latency);
          setWebhookTestTargetUrl(res.target_url ?? null);
          if (res.mode === "live_n8n") {
            setWebhookTestStatus("ok");
            setWebhookTestMessage(res.warning ?? null);
            toast.success(
              "n8n gateway healthy",
              `${latency}ms round-trip (${res.http_status ?? 200} OK · live n8n).`
            );
          } else {
            setWebhookTestStatus("simulation");
            setWebhookTestMessage(
              res.warning ??
                "Simulated response: set N8N_BASE_URL on the server or save your n8n Instance Base URL below to hit a live workflow."
            );
            toast.info(
              "Simulation mode",
              "No live N8N_BASE_URL or workspace n8n_base_url resolved."
            );
          }
        },
        onError: (err) => {
          setWebhookTestStatus("error");
          setWebhookTestMessage(
            err instanceof Error ? err.message : "Webhook test failed."
          );
        },
      }
    );
  };

  const toggleRevealKey = React.useCallback((id: string) => {
    setRevealedKeyIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const handleCopyKey = React.useCallback((key: WorkspaceApiKey) => {
    const valueToCopy =
      key.fullKeyMock && !key.fullKeyMock.includes("••••")
        ? key.fullKeyMock
        : key.maskedKey;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(valueToCopy).catch(() => {});
    }
    setCopiedKeyId(key.id);
    toast.success("Copied to clipboard", `${key.name} token value copied.`);
    const id = window.setTimeout(() => {
      setCopiedKeyId((prev) => (prev === key.id ? null : prev));
    }, 1800);
    timersRef.current.push(id);
  }, []);

  const handleRevokeKey = React.useCallback(
    (key: WorkspaceApiKey) => {
      revokeApiKeyMutation.mutate(key.id, {
        onSuccess: () => {
          setJustCreatedKey((prev) => (prev?.id === key.id ? null : prev));
        },
      });
    },
    [revokeApiKeyMutation]
  );

  const apiKeyColumns = React.useMemo<LegacyColumnDef<WorkspaceApiKey>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Token Label & Scope",
        cell: ({ row }) => {
          const k = row.original;
          return (
            <div className="space-y-1 min-w-[200px]">
              <p className="text-xs font-semibold text-foreground">{k.name}</p>
              <span className="inline-flex rounded border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary dark:text-[#E5B8C4]">
                {k.scope}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: "maskedKey",
        header: "Secret Key",
        cell: ({ row }) => {
          const k = row.original;
          const canReveal = Boolean(
            k.fullKeyMock &&
              k.fullKeyMock !== k.maskedKey &&
              !k.fullKeyMock.includes("••••")
          );
          const isShown = canReveal && revealedKeyIds.includes(k.id);
          const isCopied = copiedKeyId === k.id;
          return (
            <div className="flex items-center gap-1.5">
              <code className="rounded border border-border bg-muted/40 px-2 py-1 font-mono text-[11px] text-foreground">
                {isShown ? k.fullKeyMock : k.maskedKey}
              </code>
              {canReveal && (
                <button
                  type="button"
                  onClick={() => toggleRevealKey(k.id)}
                  aria-label={isShown ? `Hide ${k.name}` : `Reveal ${k.name}`}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                >
                  {isShown ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleCopyKey(k)}
                aria-label={`Copy ${k.name}`}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
              >
                {isCopied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          );
        },
      },
      {
        accessorKey: "createdAt",
        header: "Created",
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap">
            {row.original.createdAt}
          </span>
        ),
      },
      {
        accessorKey: "lastUsedAt",
        header: "Last Used",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground whitespace-nowrap">
            {row.original.lastUsedAt}
          </span>
        ),
      },
      {
        id: "revoke",
        header: () => <div className="text-right">Revoke</div>,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <button
              type="button"
              disabled={revokeApiKeyMutation.isPending}
              onClick={() => handleRevokeKey(row.original)}
              aria-label={`Revoke ${row.original.name}`}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-destructive hover:bg-muted disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ),
      },
    ],
    [
      copiedKeyId,
      handleCopyKey,
      handleRevokeKey,
      revealedKeyIds,
      revokeApiKeyMutation.isPending,
      toggleRevealKey,
    ]
  );

  const apiKeyTable = useLegacyTable({
    data: apiKeys,
    columns: apiKeyColumns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <>
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="workspace" className="gap-1.5">
            <Building2 className="h-3.5 w-3.5" />
            <span>Workspace Info</span>
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-1.5">
            <KeyRound className="h-3.5 w-3.5" />
            <span>Security & API Keys</span>
          </TabsTrigger>
          <TabsTrigger value="llm" className="gap-1.5">
            <Bot className="h-3.5 w-3.5" />
            <span>LLM & BYOK Config</span>
          </TabsTrigger>
          <TabsTrigger value="n8n" className="gap-1.5">
            <Webhook className="h-3.5 w-3.5" />
            <span>n8n & Integration Settings</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Workspace Info */}
        <TabsContent value="workspace">
          <form
            onSubmit={handleSaveWorkspaceInfo}
            className="grid grid-cols-1 gap-6 lg:grid-cols-12"
          >
            <Card className="lg:col-span-7">
              <CardHeader className="border-b border-border pb-4">
                <CardTitle className="text-base">
                  Organization & AI Defaults
                </CardTitle>
                <CardDescription>
                  Workspace metadata, timezone alignment, and autonomous sync
                  schedules.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      Workspace Name
                    </label>
                    <Input
                      required
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      Industry / Vertical
                    </label>
                    <Input
                      required
                      value={industryVertical}
                      onChange={(e) => setIndustryVertical(e.target.value)}
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      Default Timezone
                    </label>
                    <select
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      aria-label="Default timezone"
                      className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                    >
                      {TIMEZONES.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      AI Agent Default Tone
                    </label>
                    <select
                      value={aiDefaultTone}
                      onChange={(e) =>
                        setAiDefaultTone(
                          e.target.value as WorkspaceSettings["aiDefaultTone"]
                        )
                      }
                      aria-label="AI agent default tone"
                      className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                    >
                      {AGENT_TONES.map((tone) => (
                        <option key={tone} value={tone}>
                          {tone}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-3 border-t border-border pt-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        Auto-sync URLs daily via n8n
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Crawl registered documentation URLs every night at 02:00
                        UTC and refresh stale vector chunks.
                      </p>
                    </div>
                    <Switch
                      checked={autoSyncDailyViaN8n}
                      onCheckedChange={setAutoSyncDailyViaN8n}
                      aria-label="Auto-sync URLs daily via n8n"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        PII Redaction in AI Transcripts
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Mask card numbers and government IDs prior to RAG
                        indexing.
                      </p>
                    </div>
                    <Switch
                      checked={piiRedactionEnabled}
                      onCheckedChange={setPiiRedactionEnabled}
                      aria-label="PII Redaction in AI Transcripts"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        Auto-Create CRM Contacts
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Promote qualified AI chat prospects directly into CRM
                        Contacts.
                      </p>
                    </div>
                    <Switch
                      checked={autoCrmSyncEnabled}
                      onCheckedChange={setAutoCrmSyncEnabled}
                      aria-label="Auto-Create CRM Contacts"
                    />
                  </div>
                </div>

                <div className="flex justify-end border-t border-border pt-4">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={saveSettingsMutation.isPending}
                  >
                    {saveSettingsMutation.isPending
                      ? "Saving..."
                      : "Save Changes"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader className="border-b border-border pb-4">
                <CardTitle className="text-base">
                  Appearance & Shell Navigation
                </CardTitle>
                <CardDescription>
                  Synced live across the workspace via Zustand persistence.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-5 space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-foreground">
                    Theme Preference
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "light", label: "Light", Icon: Sun },
                        { id: "dark", label: "Dark", Icon: Moon },
                        { id: "system", label: "System", Icon: Monitor },
                      ] as {
                        id: ThemePreference;
                        label: string;
                        Icon: typeof Sun;
                      }[]
                    ).map(({ id, label, Icon }) => {
                      const active = themePreference === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setThemePreference(id);
                            toast.info("Theme updated", `Appearance set to ${label}.`);
                          }}
                          className={`flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-4">
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      Collapsed Sidebar Navigation
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Render compact icon rail with hover labels
                    </p>
                  </div>
                  <Switch
                    checked={sidebarCollapsed}
                    onCheckedChange={setSidebarCollapsed}
                    aria-label="Collapsed Sidebar Navigation"
                  />
                </div>

                <div className="rounded-md border border-border bg-muted/30 p-3.5 text-xs space-y-1">
                  <p className="font-semibold text-foreground">
                    Workspace Slug & Currency
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {settings.slug} · {settings.defaultCurrency} ·{" "}
                    {settings.dataRetentionDays}-day retention
                  </p>
                </div>
              </CardContent>
            </Card>
          </form>
        </TabsContent>

        {/* Tab 2: Security & API Keys */}
        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader className="border-b border-border pb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
                  <span>Authentication & Session Guardrails</span>
                </CardTitle>
                <CardDescription>
                  Enforce MFA requirements and idle timeout limits for workspace
                  administrators.
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveSecurity}
                disabled={saveSettingsMutation.isPending}
              >
                {saveSettingsMutation.isPending
                  ? "Saving..."
                  : "Save Security Policy"}
              </Button>
            </CardHeader>
            <CardContent className="pt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="flex items-center justify-between rounded-md border border-border p-4">
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Require 2FA for all admins
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Enforces TOTP or hardware passkeys for Super Admin and Team
                    Admin seats.
                  </p>
                </div>
                <Switch
                  checked={require2fa}
                  onCheckedChange={setRequire2fa}
                  aria-label="Require 2FA for all admins"
                />
              </div>

              <div className="flex items-center justify-between rounded-md border border-border p-4 gap-4">
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Idle Session Timeout
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Require SSO re-authentication after inactivity.
                  </p>
                </div>
                <select
                  value={sessionTimeout}
                  onChange={(e) => setSessionTimeout(Number(e.target.value))}
                  aria-label="Idle session timeout"
                  className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                >
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                  <option value={60}>60 minutes</option>
                  <option value={240}>4 hours</option>
                  <option value={1440}>24 hours</option>
                </select>
              </div>
            </CardContent>
          </Card>

          {justCreatedKey && (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  Save your new API secret now ({justCreatedKey.name})
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Only the key prefix and SHA-256 hash are stored in the
                  database. This plaintext token cannot be recovered once
                  dismissed.
                </p>
                <code className="inline-block max-w-full truncate rounded border border-emerald-500/30 bg-background px-2.5 py-1 font-mono text-xs text-foreground">
                  {justCreatedKey.fullKeyMock}
                </code>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleCopyKey(justCreatedKey)}
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Secret</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setJustCreatedKey(null)}
                  aria-label="Dismiss new API key banner"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}

          <Card>
            <CardHeader className="border-b border-border py-4 px-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Workspace API Keys</CardTitle>
                <CardDescription>
                  Scoped bearer tokens used by ingestion webhooks, n8n nodes,
                  and analytics exports.
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setApiKeyModalOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Generate New API Key</span>
              </Button>
            </CardHeader>

            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  {apiKeyTable.getHeaderGroups().map((hg) => (
                    <TableRow key={hg.id} className="hover:bg-transparent">
                      {hg.headers.map((header) => (
                        <TableHead key={header.id}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {apiKeyTable.getRowModel().rows.length > 0 ? (
                    apiKeyTable.getRowModel().rows.map((row) => (
                      <TableRow key={row.id}>
                        {row.getVisibleCells().map((cell) => (
                          <TableCell key={cell.id}>
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext()
                            )}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={apiKeyColumns.length}
                        className="h-24 text-center text-xs text-muted-foreground"
                      >
                        No active API keys. Generate one to integrate external
                        services.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: LLM & BYOK Config */}
        <TabsContent value="llm">
          <Card>
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-base">
                LLM Routing & Bring-Your-Own-Key (BYOK)
              </CardTitle>
              <CardDescription>
                Select the default foundation model for autonomous RAG
                completions and configure encrypted enterprise provider keys.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              <form
                onSubmit={handleSaveLlmConfig}
                className="space-y-5 max-w-2xl"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      Default LLM Provider
                    </label>
                    <select
                      value={llmProvider}
                      onChange={(e) => {
                        const nextProvider = e.target
                          .value as WorkspaceSettings["llmProvider"];
                        setLlmProvider(nextProvider);
                        setDefaultModel(MODELS_BY_PROVIDER[nextProvider][0]);
                      }}
                      aria-label="Default LLM provider"
                      className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                    >
                      <option value="OpenAI">OpenAI</option>
                      <option value="Anthropic">Anthropic</option>
                      <option value="Google Gemini">Google Gemini</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      Default Model
                    </label>
                    <select
                      value={defaultModel}
                      onChange={(e) => setDefaultModel(e.target.value)}
                      aria-label="Default LLM model"
                      className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                    >
                      {MODELS_BY_PROVIDER[llmProvider].map((modelName) => (
                        <option key={modelName} value={modelName}>
                          {modelName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-4 border-t border-border pt-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      BYOK OpenAI Secret Key (Optional)
                    </label>
                    <div className="flex items-center gap-2">
                      <Input
                        type={showOpenAiKey ? "text" : "password"}
                        value={byokOpenAiKey}
                        onChange={(e) => setByokOpenAiKey(e.target.value)}
                        placeholder="sk-proj-..."
                        className="h-9 font-mono text-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowOpenAiKey((v) => !v)}
                        aria-label="Toggle OpenAI key visibility"
                      >
                        {showOpenAiKey ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">
                      BYOK Anthropic Secret Key (Optional)
                    </label>
                    <div className="flex items-center gap-2">
                      <Input
                        type={showAnthropicKey ? "text" : "password"}
                        value={byokAnthropicKey}
                        onChange={(e) => setByokAnthropicKey(e.target.value)}
                        placeholder="sk-ant-..."
                        className="h-9 font-mono text-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowAnthropicKey((v) => !v)}
                        aria-label="Toggle Anthropic key visibility"
                      >
                        {showAnthropicKey ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end border-t border-border pt-4">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={saveSettingsMutation.isPending}
                  >
                    {saveSettingsMutation.isPending
                      ? "Saving..."
                      : "Save LLM Config"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 4: n8n & Integration Settings */}
        <TabsContent value="n8n">
          <Card>
            <CardHeader className="border-b border-border pb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">
                  n8n Orchestrator & Webhook Endpoints
                </CardTitle>
                <CardDescription>
                  Configure signed inbound/outbound webhook URLs for ingestion,
                  chat triage, and scheduled knowledge sync.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {webhookTestStatus === "ok" && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    <Activity className="h-3 w-3" />
                    <span>Live 200 OK · {webhookLatencyMs}ms</span>
                  </span>
                )}
                {webhookTestStatus === "simulation" && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-1 font-mono text-[11px] font-medium text-amber-700 dark:text-amber-400">
                    <Activity className="h-3 w-3" />
                    <span>Simulation · No live URL</span>
                  </span>
                )}
                {webhookTestStatus === "error" && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-destructive/35 bg-destructive/10 px-2 py-1 font-mono text-[11px] font-medium text-destructive">
                    <Activity className="h-3 w-3" />
                    <span>Connection Failed</span>
                  </span>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleTestWebhookConnection}
                  disabled={webhookTestStatus === "testing"}
                >
                  <Activity className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
                  <span>
                    {webhookTestStatus === "testing"
                      ? "Testing Connection..."
                      : "Test Webhook Connection"}
                  </span>
                </Button>
              </div>
            </CardHeader>

            <CardContent className="pt-5 space-y-4">
              {webhookTestMessage && (
                <div
                  role="status"
                  className={`max-w-2xl rounded-md border px-3.5 py-2.5 text-xs ${
                    webhookTestStatus === "error"
                      ? "border-destructive/35 bg-destructive/10 text-destructive"
                      : "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                  }`}
                >
                  {webhookTestMessage}
                </div>
              )}
              {webhookTestStatus === "ok" && webhookTestTargetUrl && (
                <p className="max-w-2xl font-mono text-[11px] text-muted-foreground break-all">
                  Verified handshake target: {webhookTestTargetUrl}
                </p>
              )}
              <form
                onSubmit={handleSaveN8nSettings}
                className="space-y-4 max-w-2xl"
              >
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">
                    n8n Instance Base URL
                  </label>
                  <Input
                    value={n8nBaseUrl}
                    onChange={(e) => setN8nBaseUrl(e.target.value)}
                    placeholder="https://your-instance.app.n8n.cloud"
                    className="h-9 font-mono text-xs"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Used to resolve <span className="font-mono">/webhook/kestrel-test</span> when server env vars are not set. Trailing slashes are trimmed automatically.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">
                    Knowledge Ingestion Webhook URL (Optional)
                  </label>
                  <Input
                    value={n8nIngestionUrl}
                    onChange={(e) => setN8nIngestionUrl(e.target.value)}
                    placeholder="Defaults to <base>/webhook/kestrel-ingest"
                    className="h-9 font-mono text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">
                    24/7 Support & Lead Triage Webhook URL (Optional)
                  </label>
                  <Input
                    value={n8nChatUrl}
                    onChange={(e) => setN8nChatUrl(e.target.value)}
                    placeholder="Defaults to <base>/webhook/kestrel-playground"
                    className="h-9 font-mono text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">
                    Scheduled Knowledge Re-sync Webhook URL (Optional)
                  </label>
                  <Input
                    value={n8nResyncUrl}
                    onChange={(e) => setN8nResyncUrl(e.target.value)}
                    placeholder="Defaults to <base>/webhook/kestrel-resync"
                    className="h-9 font-mono text-xs"
                  />
                </div>

                <div className="flex justify-end border-t border-border pt-4">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={saveSettingsMutation.isPending}
                  >
                    {saveSettingsMutation.isPending
                      ? "Saving..."
                      : "Save Integration Settings"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <GenerateApiKeyModal
        onCreated={(created) => {
          setJustCreatedKey(created);
          setRevealedKeyIds((prev) => [...prev, created.id]);
        }}
      />
    </>
  );
}
