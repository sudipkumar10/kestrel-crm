"use client";

import * as React from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import type { DailyMetricPoint } from "@/types/crm";
import { useUiStore } from "@/stores/ui-store";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface ConversionChartCardProps {
  series: DailyMetricPoint[];
  dateRange: "7d" | "30d" | "90d";
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  dataKey?: string;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
}

function ChartTooltipContent({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border border-border bg-popover px-3.5 py-2.5 shadow-md text-xs text-popover-foreground">
      <p className="mb-1.5 font-semibold text-foreground">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => {
          const isCurrency = entry.dataKey === "pipelineUsd";
          const formatted =
            typeof entry.value === "number"
              ? isCurrency
                ? `$${entry.value.toLocaleString()}`
                : entry.value.toLocaleString()
              : entry.value;
          return (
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
                {formatted}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ConversionChartCard({
  series,
  dateRange,
}: ConversionChartCardProps) {
  const theme = useUiStore((s) => s.theme);
  const [activeTab, setActiveTab] = React.useState<
    "overview" | "queries" | "pipeline"
  >("overview");

  const primaryStroke = theme === "dark" ? "#C97D93" : "#713B4B";
  const secondaryStroke = theme === "dark" ? "#94A3B8" : "#645A5E";
  const barFill = theme === "dark" ? "rgba(201, 125, 147, 0.35)" : "rgba(113, 59, 75, 0.22)";
  const gridStroke = theme === "dark" ? "#2C2528" : "#ECE7E9";
  const axisTickColor = theme === "dark" ? "#A69BA0" : "#645A5E";

  const rangeSubtitle =
    dateRange === "7d"
      ? "Daily breakdown for the past 7 days"
      : dateRange === "30d"
      ? "Daily breakdown for the past 30 days"
      : "Weekly aggregated trend over the past 90 days";

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-3">
        <div>
          <CardTitle>Lead Conversion & AI Query Volume</CardTitle>
          <CardDescription className="mt-1">{rangeSubtitle}</CardDescription>
        </div>

        <div
          role="tablist"
          aria-label="Chart view switcher"
          className="inline-flex items-center rounded-lg border border-border bg-background p-1 self-start sm:self-auto"
        >
          {(
            [
              { id: "overview", label: "Overview" },
              { id: "queries", label: "Query Volume" },
              { id: "pipeline", label: "Lead Pipeline" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex-1 pt-2">
        <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          {activeTab === "overview" && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 rounded-xs"
                  style={{ backgroundColor: primaryStroke }}
                />
                <span>AI Queries</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 rounded-xs"
                  style={{ backgroundColor: secondaryStroke }}
                />
                <span>Leads Captured</span>
              </span>
            </>
          )}
          {activeTab === "queries" && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 rounded-xs"
                  style={{ backgroundColor: primaryStroke }}
                />
                <span>AI Queries</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 rounded-xs"
                  style={{ backgroundColor: "#D97706" }}
                />
                <span>Slack Escalations</span>
              </span>
            </>
          )}
          {activeTab === "pipeline" && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 rounded-xs"
                  style={{ backgroundColor: primaryStroke }}
                />
                <span>Leads Captured</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 rounded-xs"
                  style={{ backgroundColor: secondaryStroke }}
                />
                <span>Pipeline Value ($)</span>
              </span>
            </>
          )}
        </div>

        <div className="relative h-[290px] w-full">
          {series.every(
            (pt) =>
              pt.aiQueries === 0 &&
              pt.leadsCaptured === 0 &&
              pt.escalations === 0 &&
              pt.pipelineUsd === 0
          ) ? (
            <div className="flex h-full flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-6 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-[#E5B8C4]">
                <BarChart3 className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-medium text-foreground">
                No activity data yet
              </p>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                Add your first lead or upload a knowledge source to start tracking AI queries, escalations, and conversion trends.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Button asChild size="sm">
                  <Link href="/crm/contacts">Add your first lead</Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href="/ai/knowledge-base">Upload knowledge source</Link>
                </Button>
              </div>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={series}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
              <defs>
                <linearGradient id="plumArea" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={primaryStroke}
                    stopOpacity={theme === "dark" ? 0.32 : 0.2}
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
                tick={{ fontSize: 11, fill: axisTickColor }}
                tickLine={false}
                axisLine={false}
                minTickGap={20}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: axisTickColor }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11, fill: axisTickColor }}
                tickLine={false}
                axisLine={false}
                hide={activeTab === "queries"}
                tickFormatter={(v: number) =>
                  activeTab === "pipeline" ? `$${Math.round(v / 1000)}k` : `${v}`
                }
              />
              <RechartsTooltip content={<ChartTooltipContent />} />

              {activeTab === "overview" && (
                <>
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="aiQueries"
                    name="AI Queries"
                    stroke={primaryStroke}
                    strokeWidth={2}
                    fill="url(#plumArea)"
                  />
                  <Bar
                    yAxisId="right"
                    dataKey="leadsCaptured"
                    name="Leads Captured"
                    fill={barFill}
                    stroke={secondaryStroke}
                    strokeWidth={1}
                    radius={[3, 3, 0, 0]}
                    barSize={dateRange === "30d" ? 10 : 18}
                  />
                </>
              )}

              {activeTab === "queries" && (
                <>
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="aiQueries"
                    name="AI Queries"
                    stroke={primaryStroke}
                    strokeWidth={2}
                    fill="url(#plumArea)"
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="escalations"
                    name="Slack Escalations"
                    stroke="#D97706"
                    strokeWidth={2}
                    dot={false}
                  />
                </>
              )}

              {activeTab === "pipeline" && (
                <>
                  <Bar
                    yAxisId="left"
                    dataKey="leadsCaptured"
                    name="Leads Captured"
                    fill={primaryStroke}
                    radius={[3, 3, 0, 0]}
                    barSize={dateRange === "30d" ? 12 : 20}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="pipelineUsd"
                    name="Pipeline Value"
                    stroke={secondaryStroke}
                    strokeWidth={2}
                    dot={false}
                  />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
