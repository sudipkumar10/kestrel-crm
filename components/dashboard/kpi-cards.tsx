"use client";

import * as React from "react";
import { Line, LineChart, ResponsiveContainer } from "recharts";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { DailyMetricPoint, KpiSummary } from "@/types/crm";
import { useUiStore } from "@/stores/ui-store";
import { Card, CardContent } from "@/components/ui/card";

interface KpiCardsProps {
  summary: KpiSummary;
  series: DailyMetricPoint[];
}

export function KpiCards({ summary, series }: KpiCardsProps) {
  const theme = useUiStore((s) => s.theme);
  const sparkStroke = theme === "dark" ? "#C97D93" : "#713B4B";
  const sparkData = series.slice(-10);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card>
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">
              Total Conversations
            </p>
            {summary.conversationsDeltaPct !== 0 && (
              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                <ArrowUpRight className="h-3 w-3" />+{summary.conversationsDeltaPct}%
              </span>
            )}
          </div>

          <div className="mt-2.5 flex items-end justify-between gap-3">
            <div>
              <p className="font-display text-2xl font-bold tabular-nums text-foreground">
                {summary.totalConversations.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {summary.aiQueries30d.toLocaleString()} total AI turns
              </p>
            </div>
            <div className="h-10 w-20 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sparkData}>
                  <Line
                    type="monotone"
                    dataKey="aiQueries"
                    stroke={sparkStroke}
                    strokeWidth={1.75}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">
              Leads Captured & Qualified
            </p>
            <span className="inline-flex items-center rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-primary dark:bg-primary/25 dark:text-[#E5B8C4]">
              {summary.conversionRatePct}% conv.
            </span>
          </div>

          <div className="mt-2.5 flex items-end justify-between gap-3">
            <div>
              <p className="font-display text-2xl font-bold tabular-nums text-foreground">
                {summary.leadsCaptured30d.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {summary.leadsDeltaPct !== 0
                  ? `+${summary.leadsDeltaPct}% vs. previous period`
                  : summary.leadsCaptured30d === 0
                  ? "No leads added yet"
                  : "Current period total"}
              </p>
            </div>
            <div className="h-10 w-20 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sparkData}>
                  <Line
                    type="monotone"
                    dataKey="leadsCaptured"
                    stroke={sparkStroke}
                    strokeWidth={1.75}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">
              Slack Escalation Rate
            </p>
            <span className="inline-flex items-center rounded bg-amber-500/12 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-amber-700 dark:text-amber-400">
              {summary.escalationCount.toLocaleString()} handoffs
            </span>
          </div>

          <div className="mt-2.5">
            <div className="flex items-baseline gap-2">
              <p className="font-display text-2xl font-bold tabular-nums text-foreground">
                {summary.escalationRatePct}%
              </p>
              {summary.escalationDeltaPct !== 0 && (
                <span className="inline-flex items-center gap-0.5 text-xs font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                  <ArrowDownRight className="h-3.5 w-3.5" />
                  {summary.escalationDeltaPct}%
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {summary.totalConversations === 0
                ? "No escalations recorded"
                : `${summary.resolutionRatePct}% resolved without human handoff`}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">
              Estimated Value Saved
            </p>
            <span className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-foreground">
              {summary.hoursSaved30d.toLocaleString()} hrs
            </span>
          </div>

          <div className="mt-2.5">
            <p className="font-display text-2xl font-bold tabular-nums text-foreground">
              ${summary.valueSavedUsd.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {summary.avgFirstResponseSec > 0
                ? `Avg response ${summary.avgFirstResponseSec}s · $60/hr benchmark`
                : "Awaiting live conversation data"}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
