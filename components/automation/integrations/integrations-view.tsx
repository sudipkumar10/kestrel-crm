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
  BellRing,
  Calendar,
  Check,
  Database,
  Hash,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Webhook,
  Workflow,
} from "lucide-react";
import { useIntegrations } from "@/hooks/use-crm-data";
import {
  useActiveWorkspaceKey,
  useTestN8nWebhookMutation,
  useToggleSlackRoutingMutation,
} from "@/hooks/use-crm-mutations";
import { useWorkspaceContext } from "@/components/providers/workspace-provider";
import { useUiStore } from "@/stores/ui-store";
import { QueryErrorBanner, TableRowsSkeleton } from "@/components/ui/skeleton";
import type { IntegrationItem, SlackChannelMapping } from "@/types/crm";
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
  IntegrationConfigDrawer,
  SlackMappingModal,
} from "./integration-modals";

type IntegrationsQueryData = {
  slackMappings: SlackChannelMapping[];
  integrations: IntegrationItem[];
};

function IntegrationIcon({ category }: { category: IntegrationItem["category"] }) {
  const cls = "h-4 w-4 text-primary dark:text-[#D18B9F]";
  if (category === "Automation") return <Workflow className={cls} />;
  if (category === "Vector Store") return <Layers className={cls} />;
  if (category === "CRM Sync") return <Database className={cls} />;
  if (category === "Calendar") return <Calendar className={cls} />;
  if (category === "Webhook API") return <Webhook className={cls} />;
  return <Hash className={cls} />;
}

export function IntegrationsView() {
  const { activeWorkspace } = useWorkspaceContext();
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();
  const { data, isLoading, isError, error, refetch } = useIntegrations();
  const toggleSlackMutation = useToggleSlackRoutingMutation();
  const testWebhookMutation = useTestN8nWebhookMutation();

  const setEditingSlackMappingId = useUiStore(
    (s) => s.setEditingSlackMappingId
  );
  const setConfiguringIntegrationId = useUiStore(
    (s) => s.setConfiguringIntegrationId
  );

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
    }, 2800);
    timersRef.current.push(id);
  }, []);

  const activeChannelsCount = React.useMemo(
    () => data.slackMappings.filter((m) => m.active).length,
    [data.slackMappings]
  );

  const total24hAlerts = React.useMemo(
    () => data.slackMappings.reduce((sum, m) => sum + m.messages24h, 0),
    [data.slackMappings]
  );

  const filteredMappings = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.slackMappings;
    return data.slackMappings.filter((m) =>
      `${m.slackChannel} ${m.purpose} ${m.eventType} ${m.routingRule}`
        .toLowerCase()
        .includes(q)
    );
  }, [data.slackMappings, search]);

  const handleToggleMapping = React.useCallback(
    (mapping: SlackChannelMapping, checked: boolean) => {
      toggleSlackMutation.mutate(
        { routingId: mapping.id, active: checked },
        {
          onSuccess: () => {
            showToast(
              `${mapping.slackChannel} routing ${checked ? "activated" : "paused"}`
            );
          },
        }
      );
    },
    [showToast, toggleSlackMutation]
  );

  const handleTestChannelAlert = React.useCallback(
    (mapping: SlackChannelMapping) => {
      queryClient.setQueryData<IntegrationsQueryData>(
        ["integrations", workspaceId],
        (prev) => ({
          slackMappings: (prev?.slackMappings ?? []).map((m) =>
            m.id === mapping.id
              ? {
                  ...m,
                  messages24h: m.messages24h + 1,
                  messagesForwarded30d: m.messagesForwarded30d + 1,
                }
              : m
          ),
          integrations: prev?.integrations ?? [],
        })
      );
      showToast(
        `Sent Slack Block Kit test alert to ${mapping.slackChannel}`
      );
    },
    [queryClient, showToast, workspaceId]
  );

  const handleToggleIntegration = (item: IntegrationItem, checked: boolean) => {
    queryClient.setQueryData<IntegrationsQueryData>(
      ["integrations", workspaceId],
      (prev) => ({
        slackMappings: prev?.slackMappings ?? [],
        integrations: (prev?.integrations ?? []).map((it) =>
          it.id === item.id
            ? {
                ...it,
                connected: checked,
                lastEventAt: checked ? "Resumed just now" : "Paused just now",
              }
            : it
        ),
      })
    );
    showToast(`${item.name} ${checked ? "connected" : "paused"}`);
  };

  const handleTestWorkspaceConnection = () => {
    testWebhookMutation.mutate(
      {
        endpointName: "Slack & n8n Bridge",
        triggerSource: "Integrations Health Check · Slack Grid",
        payload: {
          event: "kestrel.slack.healthcheck",
          active_channels: activeChannelsCount,
        },
      },
      {
        onSuccess: (res) => {
          showToast(
            `Slack & n8n bridge verified (${res.mode === "live_n8n" ? "live" : "gateway"} · ${
              res.duration_ms ?? 45
            } ms across ${activeChannelsCount} channels)`
          );
        },
      }
    );
  };

  const columns = React.useMemo<LegacyColumnDef<SlackChannelMapping>[]>(
    () => [
      {
        accessorKey: "slackChannel",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span>Slack Channel</span>
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-primary dark:text-[#E5B8C4] whitespace-nowrap">
            {row.original.slackChannel}
          </span>
        ),
      },
      {
        accessorKey: "purpose",
        header: "Intended Purpose",
        cell: ({ row }) => (
          <div className="min-w-[180px] max-w-[240px]">
            <p className="text-xs text-foreground leading-snug">
              {row.original.purpose}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "eventType",
        header: "AI Trigger Event",
        cell: ({ row }) => (
          <span className="text-xs font-medium text-foreground whitespace-nowrap">
            {row.original.eventType}
          </span>
        ),
      },
      {
        accessorKey: "routingRule",
        header: "Action / Output",
        cell: ({ row }) => (
          <div className="min-w-[210px] max-w-[290px] space-y-0.5">
            <p className="text-xs text-foreground">
              {row.original.routingRule}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {row.original.agentBehavior}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "active",
        header: "Integration Status",
        cell: ({ row }) => {
          const m = row.original;
          return (
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                  m.active
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "border-border bg-muted text-muted-foreground"
                }`}
              >
                {m.active ? "Connected · Active" : "Paused"}
              </span>
              <Switch
                checked={m.active}
                onCheckedChange={(checked) => handleToggleMapping(m, checked)}
                aria-label={`Toggle ${m.slackChannel}`}
              />
            </div>
          );
        },
      },
      {
        accessorKey: "messages24h",
        header: () => <div className="text-right">24h Activity</div>,
        cell: ({ row }) => (
          <div className="text-right font-mono tabular-nums">
            <p className="text-xs font-semibold text-foreground">
              {row.original.messages24h} today
            </p>
            <p className="text-[11px] text-muted-foreground">
              {row.original.messagesForwarded30d} / 30d
            </p>
          </div>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const m = row.original;
          return (
            <div className="flex items-center justify-end gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setEditingSlackMappingId(m.id)}
                className="h-7 px-2 text-xs"
              >
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleTestChannelAlert(m)}
                className="h-7 px-2 text-xs"
              >
                <Send className="h-3 w-3 text-primary dark:text-[#D18B9F]" />
                <span>Test</span>
              </Button>
            </div>
          );
        },
      },
    ],
    [
      handleTestChannelAlert,
      handleToggleMapping,
      setEditingSlackMappingId,
    ]
  );

  const table = useLegacyTable({
    data: filteredMappings,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-primary dark:text-[#D18B9F]">
            AUTOMATION · Channel Routing & Ecosystem
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Slack & Integrations
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage Slack channel routing rules, Block Kit escalation alerts, and
            connected enterprise infrastructure.
          </p>
        </div>

        {toastMsg && (
          <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}
      </div>

      {/* Workspace Connection & Health Banner */}
      <Card>
        <CardContent className="p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10">
              <Hash className="h-5 w-5 text-primary dark:text-[#E5B8C4]" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-semibold text-foreground">
                  {activeWorkspace?.name || "Workspace"} · Slack Connect
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${
                    activeChannelsCount > 0
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      : "border-border bg-muted text-muted-foreground"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {activeChannelsCount > 0
                      ? "Connected · Routes Active"
                      : "Not Connected"}
                  </span>
                </span>
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">
                {activeChannelsCount} of {data.slackMappings.length} channels active ·{" "}
                <span className="font-mono text-foreground">{total24hAlerts} events</span>{" "}
                dispatched in the last 24h
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTestWorkspaceConnection}
              disabled={testWebhookMutation.isPending}
            >
              {testWebhookMutation.isPending ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <BellRing className="h-3.5 w-3.5" />
              )}
              <span>Test Connection</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setEditingSlackMappingId("__new__")}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Channel Mapping</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Slack Integration & Message Routing Mapping Table */}
      <Card>
        <CardHeader className="border-b border-border py-4 px-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">
              Slack Channel Routing & Escalation Matrix
            </CardTitle>
            <CardDescription>
              Real-time AI event routing across sales, support, escalation, and
              daily reporting channels.
            </CardDescription>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter channels or triggers..."
              className="h-8 pl-8 text-xs"
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isError && (
            <div className="p-4">
              <QueryErrorBanner
                title="Unable to load Slack routing & integrations"
                error={error}
                onRetry={() => void refetch()}
              />
            </div>
          )}
          {isLoading ? (
            <TableRowsSkeleton rows={4} cols={6} />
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
                    className="h-24 text-center text-xs text-muted-foreground"
                  >
                    {data.slackMappings.length === 0
                      ? "No Slack channel mappings configured yet. Click Add Channel Mapping to create your first route."
                      : "No Slack channel mappings match your search."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          )}
        </CardContent>
      </Card>

      {/* Connected Ecosystem & External Integrations Cards Grid */}
      <div className="space-y-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-foreground">
            Connected Ecosystem & Infrastructure
          </h2>
          <p className="text-xs text-muted-foreground">
            Configure self-hosted n8n endpoints, vector knowledge sync, CRM
            connectors, calendar booking, and outbound webhook keys.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.integrations.map((item) => (
            <Card key={item.id}>
              <CardContent className="p-5 flex flex-col justify-between gap-4 h-full">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/40">
                        <IntegrationIcon category={item.category} />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {item.category}
                        </span>
                        <h3 className="text-sm font-semibold text-foreground truncate">
                          {item.name}
                        </h3>
                      </div>
                    </div>

                    <Switch
                      checked={item.connected}
                      onCheckedChange={(checked) =>
                        handleToggleIntegration(item, checked)
                      }
                      aria-label={`Toggle ${item.name}`}
                    />
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>

                  <div className="rounded-md border border-border bg-muted/30 px-3 py-2 space-y-1">
                    <p className="text-[11px] font-medium text-foreground truncate">
                      {item.accountLabel}
                    </p>
                    <p className="font-mono text-[10px] text-muted-foreground truncate">
                      {item.endpointUrl}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                  <div className="space-y-0.5">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                        item.connected
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-border bg-muted text-muted-foreground"
                      }`}
                    >
                      {item.connected ? "Connected" : "Paused"}
                    </span>
                    <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {item.events24h.toLocaleString()} events/24h · {item.lastEventAt}
                    </p>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setConfiguringIntegrationId(item.id)}
                    className="h-7 px-2.5 text-xs shrink-0"
                  >
                    <Settings2 className="h-3 w-3 text-primary dark:text-[#D18B9F]" />
                    <span>Configure</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <SlackMappingModal onToast={showToast} />
      <IntegrationConfigDrawer onToast={showToast} />
    </div>
  );
}
