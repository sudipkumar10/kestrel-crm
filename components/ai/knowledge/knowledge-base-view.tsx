"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  flexRender,
  type SortingState,
} from "@tanstack/react-table";
import {
  useLegacyTable,
  getCoreRowModel,
  getSortedRowModel,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";
import {
  ArrowUpDown,
  BookOpen,
  Check,
  Code2,
  Database,
  Eye,
  FileText,
  Globe,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Workflow,
} from "lucide-react";
import {
  useActivityTimeline,
  useIntegrations,
  useKnowledgeSources,
  useWorkflows,
} from "@/hooks/use-crm-data";
import {
  useActiveWorkspaceKey,
  useDeleteKnowledgeSourceMutation,
  useIngestKnowledgeSourceMutation,
  useResyncKnowledgeSourceMutation,
} from "@/hooks/use-crm-mutations";
import { useKnowledgeRealtime } from "@/hooks/use-knowledge-realtime";
import { useUiStore } from "@/stores/ui-store";
import {
  KpiGridSkeleton,
  QueryErrorBanner,
  TableRowsSkeleton,
} from "@/components/ui/skeleton";
import type {
  ActivityFeedItem,
  KnowledgeChunkPreview,
  KnowledgeSource,
  KnowledgeSourceType,
  KnowledgeSyncStatus,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChunkPreviewDrawer } from "./chunk-preview-drawer";

type IngestMode = "Web URL" | "File Upload" | "Notion Sync" | "API Ingestion";

const INGEST_MODES: { id: IngestMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "Web URL", label: "Web URL", icon: Globe },
  { id: "File Upload", label: "File Upload (PDF/Doc/CSV)", icon: Upload },
  { id: "Notion Sync", label: "Notion Sync", icon: BookOpen },
  { id: "API Ingestion", label: "API Ingestion", icon: Code2 },
];

function formatTypeLabel(t: KnowledgeSourceType) {
  if (t === "Website") return "Website (URL)";
  if (t === "PDF Document") return "Document (PDF)";
  if (t === "Notion") return "Notion Sync";
  return "API Schema";
}

export function KnowledgeBaseView() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  useKnowledgeRealtime(workspaceId, isDemoMode);
  const {
    data: sources,
    isLoading,
    isError,
    error,
    refetch,
  } = useKnowledgeSources();
  const { data: workflows } = useWorkflows();
  const { data: integrationsData } = useIntegrations();
  const { data: timeline } = useActivityTimeline();

  const ingestMutation = useIngestKnowledgeSourceMutation();
  const resyncMutation = useResyncKnowledgeSourceMutation();
  const deleteMutation = useDeleteKnowledgeSourceMutation();

  const setSelectedKnowledgeSourceId = useUiStore(
    (s) => s.setSelectedKnowledgeSourceId
  );

  const [ingestMode, setIngestMode] = React.useState<IngestMode>("Web URL");
  const [urlInput, setUrlInput] = React.useState("");
  const [titleInput, setTitleInput] = React.useState("");
  const [crawlSubpages, setCrawlSubpages] = React.useState(true);
  const [selectedFileName, setSelectedFileName] = React.useState("");
  const [syncSchedule, setSyncSchedule] = React.useState<
    "Hourly" | "Daily" | "Manual"
  >("Daily");

  const [statusFilter, setStatusFilter] = React.useState<
    "All" | KnowledgeSyncStatus
  >("All");
  const [search, setSearch] = React.useState("");
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [toastMsg, setToastMsg] = React.useState<string | null>(null);

  const timersRef = React.useRef<number[]>([]);
  React.useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const showToast = React.useCallback((msg: string) => {
    setToastMsg(msg);
    const id = window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
    timersRef.current.push(id);
  }, []);

  const metrics = React.useMemo(() => {
    const totalChunks = sources.reduce((sum, s) => sum + s.chunks, 0);
    const activeSources = sources.filter(
      (s) => s.status === "Indexed" || s.status === "Auto-synced"
    );
    const webCount = activeSources.filter((s) => s.type === "Website").length;
    const docIntegrationCount = activeSources.length - webCount;
    const activeWorkflows = workflows.filter((w) => w.active).length;
    const activeSlackChannels = integrationsData.slackMappings.filter(
      (m) => m.active
    ).length;

    return {
      totalChunks,
      activeCount: activeSources.length,
      webCount,
      docIntegrationCount,
      connectedPipelines: activeWorkflows + activeSlackChannels,
      activeWorkflows,
      activeSlackChannels,
    };
  }, [sources, workflows, integrationsData.slackMappings]);

  const filteredSources = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return sources.filter((s) => {
      if (statusFilter !== "All" && s.status !== statusFilter) return false;
      if (q) {
        const hay = `${s.title} ${s.urlOrPath} ${s.type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sources, statusFilter, search]);

  const handleIngestSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let sourceType: KnowledgeSourceType = "Website";
    let finalTitle = titleInput.trim();
    let finalPath = urlInput.trim();
    let sizeLabel = crawlSubpages ? "Subpages queued" : "Single page";

    if (ingestMode === "Web URL") {
      if (!finalPath) return;
      if (!finalPath.startsWith("http")) {
        finalPath = `https://${finalPath}`;
      }
      if (!finalTitle) {
        try {
          finalTitle = `${new URL(finalPath).hostname} — Knowledge Docs`;
        } catch {
          finalTitle = finalPath;
        }
      }
      sourceType = "Website";
    } else if (ingestMode === "File Upload") {
      const fileLabel =
        selectedFileName.trim() || "Enterprise_Product_Guide_2026.pdf";
      finalTitle = finalTitle || fileLabel;
      finalPath = `/uploads/knowledge/${fileLabel}`;
      sourceType = "PDF Document";
      sizeLabel = "2.4 MB";
    } else if (ingestMode === "Notion Sync") {
      if (!finalPath) finalPath = "notion://revops/sales-playbooks";
      finalTitle = finalTitle || "Notion Revenue & Objection Playbook";
      sourceType = "Notion";
      sizeLabel = "24 pages";
    } else {
      if (!finalPath) finalPath = "https://api.kestrelcrm.io/v2/schema.json";
      finalTitle = finalTitle || "Partner Integration OpenAPI Spec";
      sourceType = "REST API";
      sizeLabel = "48 endpoints";
    }

    const newId = `kb-${Date.now()}`;
    const addedChunksCount = ingestMode === "Web URL" && crawlSubpages ? 128 : 64;
    const newSource: KnowledgeSource = {
      id: newId,
      title: finalTitle,
      type: sourceType,
      urlOrPath: finalPath,
      chunks: addedChunksCount,
      status: "Syncing",
      lastSyncedAt: "Just now",
      sizeLabel,
      syncFrequency: ingestMode === "File Upload" ? "Manual" : syncSchedule,
      crawlSubpages: ingestMode === "Web URL" ? crawlSubpages : undefined,
    };

    ingestMutation.mutate(newSource, {
      onSuccess: (result) => {
        showToast(
          result.source.status === "Syncing"
            ? `Dispatched ${result.source.title} to n8n ingestion pipeline`
            : `Indexed ${result.source.chunks} chunks from ${result.source.title}`
        );
      },
    });

    const act: ActivityFeedItem = {
      id: `act-${Date.now()}`,
      actor: "Vector Indexer",
      actorType: "system",
      action: `dispatched ${ingestMode} ingestion`,
      target: finalTitle,
      timestamp: "Just now",
      detail: `${finalPath} · ${sizeLabel}`,
    };
    queryClient.setQueryData<ActivityFeedItem[]>(
      ["activity-timeline", workspaceId],
      (prev = []) => [act, ...prev]
    );

    setUrlInput("");
    setTitleInput("");
    setSelectedFileName("");
  };

  const handleResync = React.useCallback(
    (sourceId: string) => {
      const target = sources.find((s) => s.id === sourceId);
      resyncMutation.mutate(
        { sourceId, currentChunks: target?.chunks ?? 48 },
        {
          onSuccess: () => {
            showToast(`Re-synced ${target?.title ?? "source"}`);
          },
        }
      );
    },
    [resyncMutation, showToast, sources]
  );

  const handleRemove = React.useCallback(
    (sourceId: string) => {
      const target = sources.find((s) => s.id === sourceId);
      deleteMutation.mutate(sourceId, {
        onSuccess: () => {
          showToast(`Removed ${target?.title ?? "knowledge source"}`);
        },
      });
    },
    [deleteMutation, showToast, sources]
  );

  const columns = React.useMemo<LegacyColumnDef<KnowledgeSource>[]>(
    () => [
      {
        accessorKey: "title",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span>Source Name / URL</span>
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <div className="min-w-[220px] max-w-[340px]">
            <p className="font-medium text-foreground truncate">
              {row.original.title}
            </p>
            <p className="font-mono text-[11px] text-muted-foreground truncate">
              {row.original.urlOrPath}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "type",
        header: "Type",
        cell: ({ row }) => (
          <div className="text-xs text-foreground whitespace-nowrap">
            <span>{formatTypeLabel(row.original.type)}</span>
            <span className="ml-1.5 text-muted-foreground">
              · {row.original.sizeLabel}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "chunks",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="ml-auto flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span>Chunks</span>
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-semibold tabular-nums text-foreground">
            {row.original.chunks.toLocaleString()}
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const st = row.original.status;
          const label =
            st === "Auto-synced" ? "Indexed · Auto-sync" : st;
          const cls =
            st === "Indexed" || st === "Auto-synced"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
              : st === "Syncing"
              ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
              : "border-destructive/35 bg-destructive/10 text-destructive";

          return (
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}
            >
              {st === "Syncing" && (
                <RefreshCw className="h-3 w-3 animate-spin" />
              )}
              <span>{label}</span>
            </span>
          );
        },
      },
      {
        accessorKey: "lastSyncedAt",
        header: "Last Synced",
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap">
            {row.original.lastSyncedAt}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const src = row.original;
          return (
            <div className="flex items-center justify-end gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleResync(src.id)}
                disabled={src.status === "Syncing"}
                className="h-7 px-2 text-xs"
              >
                <RefreshCw
                  className={`h-3 w-3 ${
                    src.status === "Syncing" ? "animate-spin" : ""
                  }`}
                />
                <span>Re-sync</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setSelectedKnowledgeSourceId(src.id)}
                className="h-7 px-2 text-xs"
              >
                <Eye className="h-3 w-3" />
                <span>View Chunks</span>
              </Button>
              <button
                type="button"
                onClick={() => handleRemove(src.id)}
                aria-label={`Remove ${src.title}`}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-destructive hover:bg-muted transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        },
      },
    ],
    [handleRemove, handleResync, setSelectedKnowledgeSourceId]
  );

  const table = useLegacyTable({
    data: filteredSources,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-primary dark:text-[#D18B9F]">
            AI & KNOWLEDGE · RAG Vector Corpus
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Knowledge Base
          </h1>
          <p className="text-sm text-muted-foreground">
            Ingest websites, documents, Notion workspaces, and OpenAPI schemas
            into your workspace vector index.
          </p>
        </div>

        {toastMsg && (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <Check className="h-3.5 w-3.5" />
            <span>{toastMsg}</span>
          </span>
        )}
      </div>

      {isError && (
        <QueryErrorBanner
          title="Unable to load knowledge sources"
          error={error}
          onRetry={() => void refetch()}
        />
      )}

      {/* Top Metrics Strip */}
      {isLoading ? (
        <KpiGridSkeleton count={4} />
      ) : (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Total Indexed Chunks
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-foreground">
              {metrics.totalChunks.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {Math.round((metrics.totalChunks / 10000) * 100)}% of 10,000 chunk
              quota
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Active Knowledge Sources
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-foreground">
              {metrics.activeCount}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {metrics.webCount} web · {metrics.docIntegrationCount} docs &
              integrations
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Connected Automation Pipelines
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-primary dark:text-[#E5B8C4]">
              {metrics.connectedPipelines}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {metrics.activeWorkflows} n8n workflows ·{" "}
              {metrics.activeSlackChannels} Slack channels
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Avg. Retrieval Latency
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-foreground">
              395 ms
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Hybrid BM25 + dense vector search
            </p>
          </CardContent>
        </Card>
      </div>
      )}

      {/* Multi-Mode Ingestion Card */}
      <Card>
        <CardHeader className="border-b border-border pb-4 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Knowledge Ingestion & Vector Index</CardTitle>
              <CardDescription>
                Add websites, files, Notion workspaces, or API specs to expand
                AI Concierge grounding.
              </CardDescription>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
              <Database className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
              <span>Embedding: text-embedding-3-large</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1 w-fit">
            {INGEST_MODES.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setIngestMode(m.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    ingestMode === m.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </CardHeader>

        <CardContent className="p-5">
          <form
            onSubmit={handleIngestSubmit}
            className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-end"
          >
            <div className="lg:col-span-4 space-y-1.5">
              <label
                htmlFor="ingest-title"
                className="text-xs font-medium text-foreground"
              >
                Source Label (Optional)
              </label>
              <Input
                id="ingest-title"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder={
                  ingestMode === "Web URL"
                    ? "e.g. Developer Security Portal"
                    : ingestMode === "File Upload"
                    ? "e.g. 2026 Enterprise SLA Schedule"
                    : ingestMode === "Notion Sync"
                    ? "e.g. Revenue Playbooks"
                    : "e.g. Partner Webhook OpenAPI"
                }
              />
            </div>

            {ingestMode === "File Upload" ? (
              <div className="lg:col-span-5 space-y-1.5">
                <label
                  htmlFor="ingest-file"
                  className="text-xs font-medium text-foreground"
                >
                  Document File (PDF, DOCX, CSV)
                </label>
                <label
                  htmlFor="ingest-file"
                  className="flex h-9 w-full items-center justify-between rounded-md border border-dashed border-border bg-background px-3 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground cursor-pointer"
                >
                  <span className="flex items-center gap-2 truncate">
                    <FileText className="h-3.5 w-3.5 shrink-0 text-primary dark:text-[#D18B9F]" />
                    <span className="truncate">
                      {selectedFileName ||
                        "Choose PDF / Doc / CSV or use sample whitepaper"}
                    </span>
                  </span>
                  <span className="font-medium text-primary dark:text-[#E5B8C4] shrink-0">
                    Browse
                  </span>
                  <input
                    id="ingest-file"
                    type="file"
                    accept=".pdf,.doc,.docx,.csv,.txt"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setSelectedFileName(file.name);
                    }}
                  />
                </label>
              </div>
            ) : (
              <div className="lg:col-span-5 space-y-1.5">
                <label
                  htmlFor="ingest-url"
                  className="text-xs font-medium text-foreground"
                >
                  {ingestMode === "Web URL"
                    ? "Target Website or Sitemap URL"
                    : ingestMode === "Notion Sync"
                    ? "Notion Workspace / Page URI"
                    : "OpenAPI / JSON Schema Endpoint"}
                </label>
                <Input
                  id="ingest-url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={
                    ingestMode === "Web URL"
                      ? "https://docs.kestrelcrm.io/security"
                      : ingestMode === "Notion Sync"
                      ? "notion://revops/enterprise-objections"
                      : "https://api.kestrelcrm.io/v2/openapi.json"
                  }
                  required={ingestMode === "Web URL"}
                />
              </div>
            )}

            <div className="lg:col-span-3 flex flex-wrap items-center justify-between gap-3">
              {ingestMode === "Web URL" ? (
                <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                  <Switch
                    checked={crawlSubpages}
                    onCheckedChange={setCrawlSubpages}
                    aria-label="Crawl subpages"
                  />
                  <span>Crawl subpages</span>
                </label>
              ) : ingestMode !== "File Upload" ? (
                <select
                  value={syncSchedule}
                  onChange={(e) =>
                    setSyncSchedule(
                      e.target.value as "Hourly" | "Daily" | "Manual"
                    )
                  }
                  aria-label="Sync schedule"
                  className="h-9 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                >
                  <option value="Hourly">Sync: Hourly</option>
                  <option value="Daily">Sync: Daily</option>
                  <option value="Manual">Sync: Manual</option>
                </select>
              ) : (
                <span className="text-xs text-muted-foreground">
                  512-token chunks
                </span>
              )}

              <Button
                type="submit"
                size="sm"
                className="shrink-0"
                disabled={ingestMutation.isPending}
              >
                <Database className="h-3.5 w-3.5" />
                <span>
                  {ingestMutation.isPending ? "Indexing..." : "Index & Chunk"}
                </span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Indexed Knowledge Sources Table */}
      <Card>
        <CardHeader className="border-b border-border pb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1 w-fit">
            {(
              ["All", "Indexed", "Auto-synced", "Syncing", "Error"] as const
            ).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search sources or URLs..."
              className="h-8 pl-8 text-xs"
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <TableRowsSkeleton rows={5} cols={5} />
          ) : (
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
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
              {table.getRowModel().rows.length > 0 ? (
                table.getRowModel().rows.map((row) => (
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
                    colSpan={columns.length}
                    className="h-28 text-center"
                  >
                    {sources.length === 0 ? (
                      <div className="flex flex-col items-center justify-center gap-1.5 py-2">
                        <p className="text-sm font-medium text-foreground">
                          No knowledge sources yet
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Use the ingestion panel above to upload your first PDF, crawl a URL, or connect a REST API spec.
                        </p>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        No knowledge sources match your current filter.
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          )}
        </CardContent>
      </Card>

      {/* Companion Summary Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="border-b border-border py-4 px-5">
            <CardTitle className="text-sm">Recent Vector & Pipeline Activity</CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-3">
            {timeline.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 border-b border-border pb-3 last:border-b-0 last:pb-0 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-medium text-foreground truncate">
                    {item.actor} · {item.action}
                  </p>
                  <p className="text-muted-foreground truncate">
                    {item.target}
                  </p>
                </div>
                <span className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
                  {item.timestamp}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border py-4 px-5">
            <CardTitle className="text-sm flex items-center gap-2">
              <Workflow className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
              <span>Slack & Vector Sync Health</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-3 text-xs">
            {integrationsData.slackMappings.slice(0, 3).map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 border-b border-border pb-3 last:border-b-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="font-mono font-semibold text-primary dark:text-[#E5B8C4]">
                    {m.slackChannel}
                  </p>
                  <p className="text-muted-foreground truncate">
                    {m.eventType} · {m.routingRule}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
                  {m.messagesForwarded30d} events
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <ChunkPreviewDrawer onResync={handleResync} onRemove={handleRemove} />
    </div>
  );
}
