"use client";

import * as React from "react";
import { Check, Download } from "lucide-react";
import { useUiStore } from "@/stores/ui-store";
import { useDashboardMetrics } from "@/hooks/use-crm-data";
import { downloadCsvFile } from "@/lib/export-report";
import type { ContactLead } from "@/types/crm";
import { Button } from "@/components/ui/button";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { ConversionChartCard } from "@/components/dashboard/conversion-chart-card";
import { KnowledgeIngestionPanel } from "@/components/dashboard/knowledge-ingestion-panel";
import { LeadsHandoffTable } from "@/components/dashboard/leads-handoff-table";
import { LeadDetailDrawer } from "@/components/dashboard/lead-detail-drawer";
import {
  KpiGridSkeleton,
  QueryErrorBanner,
  Skeleton,
} from "@/components/ui/skeleton";

export function DashboardView() {
  const dateRange = useUiStore((s) => s.dateRange);
  const setDateRange = useUiStore((s) => s.setDateRange);

  const {
    data: metrics,
    isLoading,
    isError,
    error,
    refetch,
  } = useDashboardMetrics(dateRange, "All");
  const [selectedLead, setSelectedLead] = React.useState<ContactLead | null>(
    null
  );
  const [exportNotice, setExportNotice] = React.useState(false);

  const handleExportReport = () => {
    if (!metrics) return;
    downloadCsvFile(
      `kestrel-dashboard-report-${dateRange}.csv`,
      [
        "Period",
        "AI Queries",
        "Leads Captured",
        "Slack Escalations",
        "Conversions",
        "Hours Saved",
        "Pipeline Influenced ($)",
      ],
      metrics.series.map((pt) => [
        pt.date,
        pt.aiQueries,
        pt.leadsCaptured,
        pt.escalations,
        pt.conversions,
        pt.hoursSaved,
        pt.pipelineUsd,
      ])
    );
    setExportNotice(true);
    setTimeout(() => setExportNotice(false), 3000);
  };

  const summary = metrics?.summary;
  const series = metrics?.series ?? [];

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
            <span>24/7 AI Sales & Support Command Center</span>
          </p>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            Dashboard Overview
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            role="group"
            aria-label="Date range selector"
            className="inline-flex items-center rounded-lg border border-border bg-card p-1"
          >
            {(
              [
                { id: "7d", label: "Last 7 Days" },
                { id: "30d", label: "Last 30 Days" },
                { id: "90d", label: "Last 90 Days" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateRange(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  dateRange === opt.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button type="button" size="sm" onClick={handleExportReport}>
            {exportNotice ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Report Downloaded</span>
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                <span>Export Report</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {isError && (
        <QueryErrorBanner
          title="Unable to load dashboard analytics"
          error={error}
          onRetry={() => void refetch()}
        />
      )}

      {isLoading ? (
        <KpiGridSkeleton count={4} />
      ) : (
        summary && <KpiCards summary={summary} series={series} />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 flex flex-col">
          {isLoading ? (
            <div className="rounded-lg border border-border bg-card p-6 space-y-4">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-[260px] w-full" />
            </div>
          ) : (
            <ConversionChartCard series={series} dateRange={dateRange} />
          )}
        </div>
        <div className="lg:col-span-4 flex flex-col">
          <KnowledgeIngestionPanel />
        </div>
      </div>

      <LeadsHandoffTable onSelectLead={setSelectedLead} />

      <LeadDetailDrawer
        lead={selectedLead}
        onClose={() => setSelectedLead(null)}
      />
    </div>
  );
}
