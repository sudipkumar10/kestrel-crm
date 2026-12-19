"use client";

import * as React from "react";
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
  Activity,
  ArrowRight,
  ArrowUpDown,
  Check,
  Clock,
  Code2,
  Copy,
  Database,
  Eye,
  Hash,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Webhook,
  Workflow,
} from "lucide-react";
import {
  useIntegrations,
  useWebhookEndpoints,
  useWorkflowExecutions,
  useWorkflows,
} from "@/hooks/use-crm-data";
import {
  useActiveWorkspaceKey,
  useInsertWorkflowExecutionMutation,
  useToggleWorkflowMutation,
} from "@/hooks/use-crm-mutations";
import { useKnowledgeRealtime } from "@/hooks/use-knowledge-realtime";
import { N8N_DYNAMIC_WORKFLOW_BLUEPRINTS } from "@/lib/n8n/workflow-templates";
import { useUiStore } from "@/stores/ui-store";
import {
  KpiGridSkeleton,
  QueryErrorBanner,
  Skeleton,
  TableRowsSkeleton,
} from "@/components/ui/skeleton";
import type {
  WebhookEndpoint,
  WorkflowExecutionLog,
  WorkflowExecutionStatus,
  WorkflowIconKey,
  WorkflowItem,
  WorkflowTriggerType,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ExecutionPayloadModal,
  ExecutionStatusBadge,
  NewWorkflowModal,
  WebhookTestModal,
  WorkflowInspectDrawer,
} from "./workflow-drawers";

type WorkflowTab = "workflows" | "history" | "webhooks" | "errors";

const TRIGGER_FILTERS: ("All Triggers" | WorkflowTriggerType)[] = [
  "All Triggers",
  "Webhook",
  "Slack Event",
  "Cron / Scheduled",
];

const STATUS_FILTERS: ("All Statuses" | WorkflowExecutionStatus)[] = [
  "All Statuses",
  "Success",
  "Warning",
  "Failed",
];

function WorkflowIcon({ iconKey }: { iconKey: WorkflowIconKey }) {
  const cls = "h-4 w-4 text-primary dark:text-[#D18B9F]";
  if (iconKey === "slack") return <Hash className={cls} />;
  if (iconKey === "shield") return <ShieldAlert className={cls} />;
  if (iconKey === "sparkles") return <Sparkles className={cls} />;
  if (iconKey === "crm") return <Database className={cls} />;
  if (iconKey === "clock") return <Clock className={cls} />;
  return <Webhook className={cls} />;
}

export function WorkflowsView() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  useKnowledgeRealtime(workspaceId, isDemoMode);
  const {
    data: workflows,
    isLoading: loadingWorkflows,
    isError: workflowsError,
    error: workflowsErrObj,
    refetch: refetchWorkflows,
  } = useWorkflows();
  const {
    data: executions,
    isLoading: loadingExecutions,
    refetch: refetchExecutions,
  } = useWorkflowExecutions();
  const { data: endpoints, refetch: refetchEndpoints } = useWebhookEndpoints();
  const { data: integrationsData } = useIntegrations();

  const toggleWorkflowMutation = useToggleWorkflowMutation();
  const insertExecutionMutation = useInsertWorkflowExecutionMutation();

  const openWorkflowDrawer = useUiStore((s) => s.openWorkflowDrawer);
  const setSelectedExecutionLogId = useUiStore(
    (s) => s.setSelectedExecutionLogId
  );
  const setWebhookTestEndpointId = useUiStore(
    (s) => s.setWebhookTestEndpointId
  );

  const [activeTab, setActiveTab] = React.useState<WorkflowTab>("workflows");
  const [triggerFilter, setTriggerFilter] = React.useState<
    "All Triggers" | WorkflowTriggerType
  >("All Triggers");
  const [statusFilter, setStatusFilter] = React.useState<
    "All Statuses" | WorkflowExecutionStatus
  >("All Statuses");
  const [search, setSearch] = React.useState("");
  const [newModalOpen, setNewModalOpen] = React.useState(false);
  const [blueprintModalOpen, setBlueprintModalOpen] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [toastMsg, setToastMsg] = React.useState<string | null>(null);

  const retryCounterRef = React.useRef(9200);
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

  const kpis = React.useMemo(() => {
    const total24h = workflows.reduce((sum, w) => sum + w.runsToday, 0);
    const activeCount = workflows.filter((w) => w.active).length;
    const pausedCount = workflows.length - activeCount;
    const avgMs =
      workflows.length > 0
        ? Math.round(
            workflows.reduce((sum, w) => sum + w.avgDurationMs, 0) /
              workflows.length
          )
        : 0;
    const avgRagMs =
      workflows.length > 0
        ? Math.round(
            workflows.reduce((sum, w) => sum + w.ragLatencyMs, 0) /
              workflows.length
          )
        : 0;
    const avgSuccess =
      workflows.length > 0
        ? (
            workflows.reduce((sum, w) => sum + w.successRatePct, 0) /
            workflows.length
          ).toFixed(1)
        : "100.0";
    const activeChannels = integrationsData.slackMappings.filter(
      (m) => m.active
    ).length;
    const slackDailyEvents = integrationsData.slackMappings.reduce(
      (sum, m) => sum + m.messages24h,
      0
    );

    return {
      total24h,
      activeCount,
      pausedCount,
      avgMs,
      avgRagMs,
      avgSuccess,
      activeChannels,
      slackDailyEvents,
    };
  }, [workflows, integrationsData.slackMappings]);

  const filteredWorkflows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return workflows.filter((w) => {
      if (triggerFilter !== "All Triggers" && w.triggerType !== triggerFilter) {
        return false;
      }
      if (q) {
        const hay = `${w.name} ${w.description} ${w.trigger} ${w.webhookUrl}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workflows, triggerFilter, search]);

  const filteredExecutions = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return executions.filter((ex) => {
      if (activeTab === "errors" && ex.status === "Success") return false;
      if (triggerFilter !== "All Triggers" && ex.triggerType !== triggerFilter) {
        return false;
      }
      if (
        activeTab !== "errors" &&
        statusFilter !== "All Statuses" &&
        ex.status !== statusFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${ex.id} ${ex.workflowName} ${ex.triggerSource}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [executions, activeTab, triggerFilter, statusFilter, search]);

  const filteredEndpoints = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return endpoints.filter((ep) => {
      if (!q) return true;
      return `${ep.name} ${ep.workflowName} ${ep.url}`
        .toLowerCase()
        .includes(q);
    });
  }, [endpoints, search]);

  const errorCount = React.useMemo(
    () => executions.filter((e) => e.status !== "Success").length,
    [executions]
  );

  const handleToggleWorkflow = (wf: WorkflowItem, checked: boolean) => {
    toggleWorkflowMutation.mutate(
      { workflowId: wf.id, active: checked },
      {
        onSuccess: () => {
          showToast(`${wf.name} ${checked ? "activated" : "paused"}`);
        },
      }
    );
  };

  const handleCopyUrl = (wfId: string, url: string) => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(wfId);
    showToast("Webhook URL copied to clipboard");
    const timer = window.setTimeout(() => {
      setCopiedId((prev) => (prev === wfId ? null : prev));
    }, 1800);
    timersRef.current.push(timer);
  };

  const handleRefreshLogs = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refetchWorkflows(),
        refetchExecutions(),
        refetchEndpoints(),
      ]);
      showToast("Execution logs & pipeline health refreshed");
    } finally {
      setRefreshing(false);
    }
  };

  const handleRetryExecution = React.useCallback(
    (log: WorkflowExecutionLog) => {
      retryCounterRef.current += 1;
      const newId = `exec-${retryCounterRef.current}`;
      const retried: WorkflowExecutionLog = {
        ...log,
        id: newId,
        status: "Success",
        durationMs: Math.max(240, Math.round(log.durationMs * 0.65)),
        timestamp: "Just now (Retry)",
        errorMessage: undefined,
        payload: {
          ...log.payload,
          retriedFrom: log.id,
          retryStatus: "200 OK · Resolved",
        },
      };

      const targetWf = workflows.find((w) => w.id === log.workflowId);
      insertExecutionMutation.mutate(
        {
          log: retried,
          currentRunsLast30d: targetWf?.runsLast30d ?? 1,
        },
        {
          onSuccess: (created) => {
            showToast(`Retried ${log.id} -> succeeded as ${created.id}`);
          },
        }
      );
    },
    [insertExecutionMutation, showToast, workflows]
  );

  const executionColumns = React.useMemo<
    LegacyColumnDef<WorkflowExecutionLog>[]
  >(
    () => [
      {
        accessorKey: "id",
        header: "Execution ID",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-foreground whitespace-nowrap">
            {row.original.id}
          </span>
        ),
      },
      {
        accessorKey: "workflowName",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span>Workflow</span>
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <div className="min-w-[200px] max-w-[300px]">
            <p className="text-xs font-medium text-foreground truncate">
              {row.original.workflowName}
            </p>
            {row.original.errorMessage && (
              <p className="text-[11px] text-amber-700 dark:text-amber-400 truncate">
                {row.original.errorMessage}
              </p>
            )}
          </div>
        ),
      },
      {
        accessorKey: "triggerSource",
        header: "Trigger Source",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {row.original.triggerSource}
          </span>
        ),
      },
      {
        accessorKey: "durationMs",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="ml-auto flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span>Duration</span>
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs tabular-nums text-foreground">
            {row.original.durationMs} ms
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <ExecutionStatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "timestamp",
        header: "Timestamp",
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap">
            {row.original.timestamp}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const ex = row.original;
          return (
            <div className="flex items-center justify-end gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setSelectedExecutionLogId(ex.id)}
                className="h-7 px-2 text-xs"
              >
                <Eye className="h-3 w-3" />
                <span>Inspect Payload</span>
              </Button>
              {ex.status !== "Success" && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleRetryExecution(ex)}
                  className="h-7 px-2 text-xs"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Retry Run</span>
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [handleRetryExecution, setSelectedExecutionLogId]
  );

  const executionTable = useLegacyTable({
    data: filteredExecutions,
    columns: executionColumns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const webhookColumns = React.useMemo<LegacyColumnDef<WebhookEndpoint>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Endpoint & Pipeline",
        cell: ({ row }) => (
          <div className="min-w-[200px]">
            <p className="text-xs font-semibold text-foreground">
              {row.original.name}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {row.original.workflowName}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "url",
        header: "Webhook URL",
        cell: ({ row }) => (
          <div className="flex items-center gap-2 max-w-[320px]">
            <span className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary dark:text-[#E5B8C4]">
              {row.original.method}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground truncate">
              {row.original.url}
            </span>
            <button
              type="button"
              onClick={() => handleCopyUrl(row.original.id, row.original.url)}
              aria-label={`Copy ${row.original.name} URL`}
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer shrink-0"
            >
              {copiedId === row.original.id ? (
                <Check className="h-3 w-3 text-emerald-600" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
          </div>
        ),
      },
      {
        accessorKey: "authHeaderStatus",
        header: "Auth Header",
        cell: ({ row }) => {
          const st = row.original.authHeaderStatus;
          const cls =
            st === "Rotation Pending"
              ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
          return (
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${cls}`}
            >
              {st}
            </span>
          );
        },
      },
      {
        accessorKey: "requests24h",
        header: () => <div className="text-right">24h Calls</div>,
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-semibold tabular-nums text-foreground">
            {row.original.requests24h.toLocaleString()}
          </div>
        ),
      },
      {
        accessorKey: "lastCalledAt",
        header: "Last Triggered",
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap">
            {row.original.lastCalledAt}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Action</div>,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setWebhookTestEndpointId(row.original.id)}
              className="h-7 px-2.5 text-xs"
            >
              <Play className="h-3 w-3 text-primary dark:text-[#D18B9F]" />
              <span>Test Webhook</span>
            </Button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [copiedId, setWebhookTestEndpointId]
  );

  const webhookTable = useLegacyTable({
    data: filteredEndpoints,
    columns: webhookColumns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-primary dark:text-[#D18B9F]">
            AUTOMATION · n8n Orchestration
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            n8n Workflows
          </h1>
          <p className="text-sm text-muted-foreground">
            Monitor event-driven RAG pipelines, inspect webhook payloads, and
            manage Slack escalation triggers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {toastMsg && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              <span>{toastMsg}</span>
            </span>
          )}

          <select
            value={triggerFilter}
            onChange={(e) =>
              setTriggerFilter(
                e.target.value as "All Triggers" | WorkflowTriggerType
              )
            }
            aria-label="Filter by trigger type"
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs text-foreground"
          >
            {TRIGGER_FILTERS.map((tf) => (
              <option key={tf} value={tf}>
                {tf}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as "All Statuses" | WorkflowExecutionStatus
              )
            }
            aria-label="Filter by execution status"
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs text-foreground"
          >
            {STATUS_FILTERS.map((sf) => (
              <option key={sf} value={sf}>
                {sf}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setBlueprintModalOpen(true)}
          >
            <Code2 className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
            <span>DB Blueprint</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRefreshLogs}
            disabled={refreshing}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>Refresh Logs</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => setNewModalOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Workflow</span>
          </Button>
        </div>
      </div>

      {workflowsError && (
        <QueryErrorBanner
          title="Unable to load live n8n workflows"
          error={workflowsErrObj}
          onRetry={() => {
            void refetchWorkflows();
            void refetchExecutions();
          }}
        />
      )}

      {/* 4 KPI Summary Cards */}
      {loadingWorkflows ? (
        <KpiGridSkeleton count={4} />
      ) : (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Total Executions (24h)</span>
              <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                +14.2%
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl font-bold tabular-nums text-foreground">
                {kpis.total24h.toLocaleString()}
              </p>
              <span className="font-mono text-xs font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                {kpis.avgSuccess}% success
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Across webhook, Slack, and scheduled triggers
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Active n8n Pipelines</span>
              <Workflow className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl font-bold tabular-nums text-foreground">
                {kpis.activeCount} / {workflows.length}
              </p>
              <span className="text-xs text-muted-foreground tabular-nums">
                {kpis.pausedCount} paused
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Real-time RAG + CRM synchronization live
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Avg Execution Time</span>
              <Activity className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
            </div>
            <p className="font-mono text-2xl font-bold tabular-nums text-foreground">
              {kpis.avgMs} ms
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              Includes ~{kpis.avgRagMs} ms vector RAG retrieval
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Slack Channels & Daily Events</span>
              <Hash className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl font-bold tabular-nums text-foreground">
                {kpis.activeChannels} channels
              </p>
              <span className="font-mono text-xs font-medium text-primary dark:text-[#E5B8C4] tabular-nums">
                {kpis.slackDailyEvents} events/24h
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Bi-directional Block Kit alerts & slash lookups
            </p>
          </CardContent>
        </Card>
      </div>
      )}

      {/* Sub-navigation Tabs + Search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-card p-1 w-fit">
          {(
            [
              {
                id: "workflows",
                label: `Active Workflows (${filteredWorkflows.length})`,
              },
              {
                id: "history",
                label: `Execution History (${executions.length})`,
              },
              {
                id: "webhooks",
                label: `Webhook Endpoints (${endpoints.length})`,
              },
              {
                id: "errors",
                label: `Error Logs (${errorCount})`,
              },
            ] as { id: WorkflowTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search workflows, webhooks, or run ID..."
            className="h-8 bg-card pl-8 text-xs"
          />
        </div>
      </div>

      {/* Tab 1: Active Workflows Cards Grid */}
      {activeTab === "workflows" && (
        <>
          {loadingWorkflows ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Skeleton className="h-56 w-full" />
              <Skeleton className="h-56 w-full" />
            </div>
          ) : filteredWorkflows.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredWorkflows.map((wf) => (
                <Card key={wf.id}>
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/40">
                          <WorkflowIcon iconKey={wf.iconKey} />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-sm font-semibold text-foreground leading-snug">
                              {wf.name}
                            </h2>
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                                wf.active
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                  : "border-border bg-muted text-muted-foreground"
                              }`}
                            >
                              {wf.active ? "Active" : "Paused"}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {wf.description}
                          </p>
                        </div>
                      </div>

                      <Switch
                        checked={wf.active}
                        onCheckedChange={(checked) =>
                          handleToggleWorkflow(wf, checked)
                        }
                        aria-label={`Toggle ${wf.name}`}
                      />
                    </div>

                    {/* Visual Step-by-Step Pipeline Chain */}
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
                      {wf.pipelineSteps.map((step, idx) => (
                        <React.Fragment key={`${wf.id}-step-${idx}`}>
                          <span className="rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground whitespace-nowrap">
                            {step}
                          </span>
                          {idx < wf.pipelineSteps.length - 1 && (
                            <ArrowRight
                              className="h-3 w-3 text-muted-foreground shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </React.Fragment>
                      ))}
                    </div>

                    {/* Copyable Webhook URL */}
                    <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-3 py-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[11px] font-medium text-muted-foreground shrink-0">
                          {wf.triggerType}
                        </span>
                        <span className="text-muted-foreground">·</span>
                        <span className="font-mono text-[11px] text-foreground truncate">
                          {wf.webhookUrl}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(wf.id, wf.webhookUrl)}
                        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-primary dark:text-[#E5B8C4] hover:bg-background transition-colors shrink-0 cursor-pointer"
                      >
                        {copiedId === wf.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy URL</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Telemetry & Actions Footer */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                        <span className="font-mono font-semibold text-foreground">
                          {wf.runsToday} runs today
                        </span>
                        <span>·</span>
                        <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          {wf.successRatePct}% ok
                        </span>
                        <span>·</span>
                        <span>Last run: {wf.lastRunAt}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openWorkflowDrawer(wf.id, "runs")}
                          className="h-7 px-2.5 text-xs"
                        >
                          <Eye className="h-3 w-3" />
                          <span>View Runs</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openWorkflowDrawer(wf.id, "edit")}
                          className="h-7 px-2.5 text-xs"
                        >
                          <Code2 className="h-3 w-3 text-primary dark:text-[#D18B9F]" />
                          <span>Edit in n8n</span>
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-10 text-center space-y-2">
                <p className="text-sm font-medium text-foreground">
                  {workflows.length === 0
                    ? "No workflows created yet"
                    : "No workflows match your active filters"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {workflows.length === 0
                    ? "Create your first workflow pipeline to connect RAG triggers, CRM updates, and Slack alerts."
                    : "Reset the trigger filter or create a new workflow pipeline."}
                </p>
                <div className="pt-2">
                  {workflows.length === 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setNewModalOpen(true)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Create workflow</span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setTriggerFilter("All Triggers");
                        setSearch("");
                      }}
                    >
                      Reset Filters
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Tab 2 & Tab 4: Execution History / Error Logs Table */}
      {(activeTab === "history" || activeTab === "errors") && (
        <Card>
          <CardHeader className="border-b border-border py-4 px-5 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">
                {activeTab === "errors"
                  ? "Workflow Warnings & Error Logs"
                  : "Execution History"}
              </CardTitle>
              <CardDescription>
                {activeTab === "errors"
                  ? "Inspect failed or degraded n8n pipeline runs and trigger local retries."
                  : "Chronological log of webhook triggers, RAG steps, and CRM sync outcomes."}
              </CardDescription>
            </div>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              Showing {filteredExecutions.length} runs
            </span>
          </CardHeader>
          <CardContent className="p-0">
            {loadingExecutions ? (
              <TableRowsSkeleton rows={5} cols={6} />
            ) : (
            <Table>
              <TableHeader>
                {executionTable.getHeaderGroups().map((hg) => (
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
                {executionTable.getRowModel().rows.length > 0 ? (
                  executionTable.getRowModel().rows.map((row) => (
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
                      colSpan={executionColumns.length}
                      className="h-24 text-center text-xs text-muted-foreground"
                    >
                      No execution logs match your current filters.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 3: Webhook Endpoints Table */}
      {activeTab === "webhooks" && (
        <Card>
          <CardHeader className="border-b border-border py-4 px-5 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">
                Webhook Ingestion Endpoints
              </CardTitle>
              <CardDescription>
                Inbound POST listeners secured via HMAC-SHA256 signatures and
                bearer verification.
              </CardDescription>
            </div>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {filteredEndpoints.length} active endpoints
            </span>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                {webhookTable.getHeaderGroups().map((hg) => (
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
                {webhookTable.getRowModel().rows.length > 0 ? (
                  webhookTable.getRowModel().rows.map((row) => (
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
                      colSpan={webhookColumns.length}
                      className="h-24 text-center text-xs text-muted-foreground"
                    >
                      No webhook endpoints match your search.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <NewWorkflowModal
        open={newModalOpen}
        onOpenChange={setNewModalOpen}
        onCreated={(name) => showToast(`Workflow "${name}" created`)}
      />
      <Dialog open={blueprintModalOpen} onOpenChange={setBlueprintModalOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Dynamic DB-Driven n8n Workflow Blueprint</DialogTitle>
            <DialogDescription>
              Every n8n pipeline reads live prompts, confidence thresholds, and
              Slack routing rules from Supabase using{" "}
              <span className="font-mono text-foreground">workspace_id</span>{" "}
              (exported in{" "}
              <span className="font-mono text-foreground">
                docs/n8n-workflows-blueprint.json
              </span>
              ).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {N8N_DYNAMIC_WORKFLOW_BLUEPRINTS.map((bp) => (
              <div
                key={bp.id}
                className="rounded-lg border border-border bg-muted/20 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    {bp.name}
                  </h3>
                  <span className="rounded border border-primary/25 bg-primary/10 px-2 py-0.5 font-mono text-[11px] text-primary dark:text-[#E5B8C4]">
                    {bp.webhookPath}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {bp.description}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {bp.nodesSummary.map((node, i) => (
                    <React.Fragment key={`${bp.id}-n-${i}`}>
                      <span className="rounded border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground">
                        {node}
                      </span>
                      {i < bp.nodesSummary.length - 1 && (
                        <ArrowRight className="h-3 w-3 text-muted-foreground" />
                      )}
                    </React.Fragment>
                  ))}
                </div>
                <div className="rounded border border-border bg-background p-2.5 space-y-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Runtime Supabase Queries
                  </p>
                  {bp.dynamicConfigQueries.map((q) => (
                    <p
                      key={q}
                      className="font-mono text-[11px] text-foreground break-all"
                    >
                      {q}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <WorkflowInspectDrawer
        onToast={showToast}
        onRetryExecution={handleRetryExecution}
      />
      <ExecutionPayloadModal onRetryExecution={handleRetryExecution} />
      <WebhookTestModal onToast={showToast} />
    </div>
  );
}
