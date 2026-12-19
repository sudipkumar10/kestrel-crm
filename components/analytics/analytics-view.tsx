"use client";

import * as React from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Check, Download } from "lucide-react";
import { useDashboardMetrics } from "@/hooks/use-crm-data";
import { useUiStore } from "@/stores/ui-store";
import { downloadCsvFile } from "@/lib/export-report";
import type { ChannelType } from "@/types/crm";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChannelPerformanceTable } from "@/components/analytics/channel-performance-table";
import {
  KpiGridSkeleton,
  QueryErrorBanner,
  Skeleton,
} from "@/components/ui/skeleton";

interface TooltipEntry {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
}

function AnalyticsTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border border-border bg-popover px-3.5 py-2.5 shadow-md text-xs text-popover-foreground">
      <p className="mb-1.5 font-semibold text-foreground">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div
            key={entry.dataKey ?? entry.name}
            className="flex items-center justify-between gap-5"
          >
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="inline-block h-2 w-2 rounded-xs"
                style={{ backgroundColor: entry.color }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {typeof entry.value === "number"
                ? entry.value.toLocaleString()
                : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const CHANNEL_OPTIONS: ("All" | ChannelType)[] = [
  "All",
  "Web Chat",
  "Slack Connect",
  "Docs & Help",
  "Email",
  "WhatsApp",
];

export function AnalyticsView() {
  const theme = useUiStore((s) => s.theme);
  const dateRange = useUiStore((s) => s.dateRange);
  const setDateRange = useUiStore((s) => s.setDateRange);

  const [channelFilter, setChannelFilter] = React.useState<
    "All" | ChannelType
  >("All");
  const [metricFocus, setMetricFocus] = React.useState<
    "all" | "conversion" | "escalations"
  >("all");
  const [exported, setExported] = React.useState(false);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useDashboardMetrics(dateRange, channelFilter);

  const summary = data?.summary;
  const series = data?.series ?? [];
  const channels = data?.channels ?? [];
  const funnel = data?.funnel ?? [];

  const primaryStroke = theme === "dark" ? "#C97D93" : "#713B4B";
  const secondaryStroke = theme === "dark" ? "#94A3B8" : "#645A5E";
  const gridStroke = theme === "dark" ? "#2C2528" : "#ECE7E9";
  const tickFill = theme === "dark" ? "#A69BA0" : "#645A5E";

  const handleExportAnalytics = () => {
    if (!channels.length) return;
    downloadCsvFile(
      `kestrel-analytics-${dateRange}-${channelFilter.toLowerCase().replace(/\s+/g, "-")}.csv`,
      [
        "Channel",
        "Segment",
        "AI Queries",
        "Qualified Leads",
        "Conversion Rate (%)",
        "Resolution Rate (%)",
        "Avg Response (s)",
        "Escalations",
        "Status",
      ],
      channels.map((ch) => [
        ch.channel,
        ch.segment,
        ch.queries,
        ch.leadsCaptured,
        ch.conversionRatePct,
        ch.aiResolutionPct,
        ch.avgResponseSec,
        ch.escalations,
        ch.status,
      ])
    );
    setExported(true);
    setTimeout(() => setExported(false), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            <span className="font-semibold text-primary dark:text-[#D18B9F]">
              MAIN
            </span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>Phase 2 · Channel & Conversion Telemetry</span>
          </p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            Analytics & Reports
          </h1>
        </div>

        <Button type="button" size="sm" onClick={handleExportAnalytics}>
          {exported ? (
            <>
              <Check className="h-3.5 w-3.5" />
              <span>CSV Exported</span>
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5" />
              <span>Export Analytics</span>
            </>
          )}
        </Button>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-lg border border-border bg-background p-1">
              {(
                [
                  { id: "7d", label: "7 Days" },
                  { id: "30d", label: "30 Days" },
                  { id: "90d", label: "90 Days" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDateRange(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    dateRange === opt.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1">
              {CHANNEL_OPTIONS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannelFilter(ch)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    channelFilter === ch
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-background p-1 self-start xl:self-auto">
            {(
              [
                { id: "all", label: "All Series" },
                { id: "conversion", label: "Lead Conversion" },
                { id: "escalations", label: "Escalation Focus" },
              ] as const
            ).map((focus) => (
              <button
                key={focus.id}
                type="button"
                onClick={() => setMetricFocus(focus.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  metricFocus === focus.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {focus.label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {isError && (
        <QueryErrorBanner
          title="Unable to load live analytics"
          error={error}
          onRetry={() => void refetch()}
        />
      )}

      {isLoading ? (
        <KpiGridSkeleton count={4} />
      ) : (
        summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-muted-foreground">
                Resolution Rate
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-display text-2xl font-bold tabular-nums text-foreground">
                  {summary.resolutionRatePct}%
                </span>
                <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  Autonomous
                </span>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                {summary.aiQueries30d.toLocaleString()} queries ·{" "}
                {channelFilter === "All" ? "All channels" : channelFilter}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-muted-foreground">
                Average Response Time
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-display text-2xl font-bold tabular-nums text-foreground">
                  {summary.avgFirstResponseSec > 0
                    ? `${summary.avgFirstResponseSec}s`
                    : "—"}
                </span>
                <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary dark:bg-primary/25 dark:text-[#E5B8C4]">
                  SLA &lt; 5s
                </span>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                First-token retrieval + citation grounding
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-muted-foreground">
                Lead Conversion Rate
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-display text-2xl font-bold tabular-nums text-foreground">
                  {summary.conversionRatePct}%
                </span>
                {summary.conversionDeltaPct !== 0 && (
                  <span className="font-mono text-xs font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                    +{summary.conversionDeltaPct}%
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                {summary.leadsCaptured30d.toLocaleString()} qualified leads
                captured
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-muted-foreground">
                Cost & Hours Saved
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-display text-2xl font-bold tabular-nums text-foreground">
                  ${summary.valueSavedUsd.toLocaleString()}
                </span>
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-foreground">
                  {summary.hoursSaved30d.toLocaleString()} hrs
                </span>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Estimated operational labor savings
              </p>
            </CardContent>
          </Card>
        </div>
        )
      )}

      {isLoading && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7 p-6 space-y-4">
            <Skeleton className="h-5 w-52" />
            <Skeleton className="h-[260px] w-full" />
          </Card>
          <Card className="lg:col-span-5 p-6 space-y-4">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-[260px] w-full" />
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <Card className="lg:col-span-7 flex flex-col">
          <CardHeader className="pb-3">
            <CardTitle>AI Queries vs. Qualified Leads & Escalations</CardTitle>
            <CardDescription>
              {channelFilter === "All"
                ? "Aggregated across all channels"
                : `Filtered to ${channelFilter}`}{" "}
              ·{" "}
              {dateRange === "7d"
                ? "Last 7 Days"
                : dateRange === "30d"
                ? "Last 30 Days"
                : "Last 90 Days"}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 pt-2">
            <div className="h-[280px] w-full">
              {series.every(
                (pt) =>
                  pt.aiQueries === 0 &&
                  pt.leadsCaptured === 0 &&
                  pt.escalations === 0
              ) ? (
                <div className="flex h-full flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-6 text-center">
                  <p className="text-sm font-medium text-foreground">
                    No analytics activity yet
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                    Once conversations and leads arrive in this workspace, trends will appear here automatically.
                  </p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={series}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                  <defs>
                    <linearGradient id="analyticsPlum" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor={primaryStroke}
                        stopOpacity={theme === "dark" ? 0.3 : 0.2}
                      />
                      <stop
                        offset="95%"
                        stopColor={primaryStroke}
                        stopOpacity={0.01}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke={gridStroke}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: tickFill }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={22}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 11, fill: tickFill }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11, fill: tickFill }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <RechartsTooltip content={<AnalyticsTooltip />} />

                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="aiQueries"
                    name="AI Queries"
                    stroke={primaryStroke}
                    strokeWidth={2}
                    fill="url(#analyticsPlum)"
                  />

                  {metricFocus !== "escalations" && (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="leadsCaptured"
                      name="Qualified Leads"
                      stroke={secondaryStroke}
                      strokeWidth={2}
                      dot={false}
                    />
                  )}

                  {metricFocus !== "conversion" && (
                    <Bar
                      yAxisId="right"
                      dataKey="escalations"
                      name="Escalations"
                      fill="#D97706"
                      fillOpacity={0.65}
                      radius={[2, 2, 0, 0]}
                      barSize={dateRange === "30d" ? 8 : 14}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 flex flex-col">
          <CardHeader className="pb-3">
            <CardTitle>Channel & Source Breakdown</CardTitle>
            <CardDescription>
              Comparing AI query volume and lead capture across entry channels
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 pt-2">
            <div className="h-[280px] w-full">
              {channels.every((c) => c.queries === 0 && c.leadsCaptured === 0) ? (
                <div className="flex h-full flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-6 text-center">
                  <p className="text-sm font-medium text-foreground">
                    No channel data yet
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                    Channel performance breakdown will populate as inbound messages are recorded.
                  </p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={channels}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                  >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke={gridStroke}
                  />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: tickFill }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="channel"
                    width={92}
                    tick={{ fontSize: 11, fill: tickFill }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <RechartsTooltip content={<AnalyticsTooltip />} />
                  <Bar
                    dataKey="queries"
                    name="AI Queries"
                    fill={primaryStroke}
                    radius={[0, 4, 4, 0]}
                    barSize={16}
                  />
                </BarChart>
              </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>AI-to-Revenue Conversion Funnel</CardTitle>
          <CardDescription>
            Stage-by-stage progression from inbound AI conversations to closed
            contracts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
            {funnel.map((stage, idx) => (
              <div
                key={stage.id}
                className="rounded-lg border border-border bg-background p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="font-mono">0{idx + 1}</span>
                  <span className="font-mono tabular-nums">
                    {idx === 0
                      ? "100% entry"
                      : `${stage.conversionFromPrevPct}% step conv.`}
                  </span>
                </div>
                <p className="text-xs font-medium text-foreground">
                  {stage.stage}
                </p>
                <p className="font-display text-xl font-bold tabular-nums text-foreground">
                  {stage.count.toLocaleString()}
                </p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.max(8, stage.shareOfTotalPct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <ChannelPerformanceTable channels={channels} />
    </div>
  );
}
