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
  ArrowUpDown,
  CalendarClock,
  CreditCard,
  Download,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useBillingSummary } from "@/hooks/use-crm-data";
import { toast } from "@/stores/toast-store";
import type { InvoiceRecord } from "@/types/crm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  QueryErrorBanner,
  Skeleton,
  TableRowsSkeleton,
} from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ManagePaymentModal, UpgradePlanModal } from "./billing-modals";

export function BillingView() {
  const {
    data: billing,
    isLoading,
    isError,
    error,
    refetch,
  } = useBillingSummary();

  const [upgradeOpen, setUpgradeOpen] = React.useState(false);
  const [paymentOpen, setPaymentOpen] = React.useState(false);
  const [sorting, setSorting] = React.useState<SortingState>([]);

  const handleDownloadInvoice = React.useCallback(
    (inv: InvoiceRecord) => {
      const content = [
        "KESTREL CRM ENTERPRISE — TAX INVOICE",
        "====================================",
        `Invoice ID:   ${inv.id}`,
        `Billing Date: ${inv.date}`,
        `Plan:         ${billing.planName} (${billing.billingCycle})`,
        `Description:  ${inv.description}`,
        `Amount Paid:  $${inv.amountUsd.toLocaleString()}.00 USD`,
        `Payment Card: ${billing.paymentMethodBrand} ending in ${billing.paymentMethodLast4}`,
        `Status:       ${inv.status}`,
      ].join("\n");

      const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${inv.id}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success("Statement downloaded", `Saved receipt ${inv.id}.txt.`);
    },
    [
      billing.billingCycle,
      billing.paymentMethodBrand,
      billing.paymentMethodLast4,
      billing.planName,
    ]
  );

  const quotas = React.useMemo(
    () => [
      {
        label: "Total AI Queries",
        used: billing.aiQueriesUsed,
        limit: billing.aiQueriesLimit,
        usedLabel: billing.aiQueriesUsed.toLocaleString(),
        limitLabel: billing.aiQueriesLimit.toLocaleString(),
        hint: "Autonomous Web Chat, Slack & API RAG completions",
      },
      {
        label: "Vector DB Chunks",
        used: billing.knowledgeChunksUsed,
        limit: billing.knowledgeChunksLimit,
        usedLabel: billing.knowledgeChunksUsed.toLocaleString(),
        limitLabel: billing.knowledgeChunksLimit.toLocaleString(),
        hint: "Indexed semantic segments across URLs, Docs & Notion",
      },
      {
        label: "Slack Connected Seats",
        used: billing.slackSeatsUsed,
        limit: billing.slackSeatsLimit,
        usedLabel: billing.slackSeatsUsed.toLocaleString(),
        limitLabel: billing.slackSeatsLimit.toLocaleString(),
        hint: "Licensed human responders in escalation channels",
      },
      {
        label: "n8n Executions",
        used: billing.n8nExecutionsUsed,
        limit: billing.n8nExecutionsLimit,
        usedLabel: billing.n8nExecutionsUsed.toLocaleString(),
        limitLabel:
          billing.n8nExecutionsLimit >= 1000
            ? `${Math.round(billing.n8nExecutionsLimit / 1000)}k`
            : billing.n8nExecutionsLimit.toLocaleString(),
        hint: "Webhook triggers, lead enrichment & CRM sync runs",
      },
    ],
    [billing]
  );

  const columns = React.useMemo<LegacyColumnDef<InvoiceRecord>[]>(
    () => [
      {
        accessorKey: "id",
        header: "Invoice ID",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-foreground whitespace-nowrap">
            {row.original.id}
          </span>
        ),
      },
      {
        accessorKey: "date",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span>Billing Date</span>
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap">
            {row.original.date}
          </span>
        ),
      },
      {
        accessorKey: "description",
        header: "Plan / Description",
        cell: ({ row }) => (
          <span className="text-xs font-medium text-foreground">
            {row.original.description}
          </span>
        ),
      },
      {
        accessorKey: "amountUsd",
        header: ({ column }) => (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
              className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <span>Amount</span>
              <ArrowUpDown className="h-3 w-3" />
            </button>
          </div>
        ),
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-semibold tabular-nums text-foreground whitespace-nowrap">
            ${row.original.amountUsd.toLocaleString()}.00
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <span className="inline-flex items-center rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            {row.original.status}
          </span>
        ),
      },
      {
        id: "download",
        header: () => <div className="text-right">Statement</div>,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => handleDownloadInvoice(row.original)}
              className="h-7 px-2.5 text-xs"
            >
              <Download className="h-3 w-3" />
              <span>Download PDF</span>
            </Button>
          </div>
        ),
      },
    ],
    [handleDownloadInvoice]
  );

  const table = useLegacyTable({
    data: billing.invoices,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-primary dark:text-[#D18B9F]">
            ADMIN · Subscription & Consumption
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Billing & Plans
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage your subscription tier, monitor AI & vector quotas, and
            download historical invoices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPaymentOpen(true)}
            disabled={isLoading}
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>Manage Payment Method</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setUpgradeOpen(true)}
            disabled={isLoading}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Upgrade Plan</span>
          </Button>
        </div>
      </div>

      {isError && (
        <QueryErrorBanner
          title="Unable to load billing summary"
          error={error}
          onRetry={() => void refetch()}
        />
      )}

      {/* Top Row: Current Subscription Plan + Usage Quotas */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardContent className="p-5 space-y-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-8 w-32" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-9 w-full" />
            </CardContent>
          </Card>
          <Card className="lg:col-span-7">
            <CardContent className="p-5 space-y-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-2.5 w-full rounded-full" />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 flex flex-col justify-between">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base">{billing.planName}</CardTitle>
                  <CardDescription className="mt-1 flex items-center gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5" />
                    <span>
                      {billing.renewalDate
                        ? `Next renewal: ${billing.renewalDate}`
                        : "No active billing cycle yet"}
                    </span>
                  </CardDescription>
                </div>
                <span className="rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary dark:text-[#E5B8C4] whitespace-nowrap">
                  Billed {billing.billingCycle}
                </span>
              </div>
            </CardHeader>

            <CardContent className="pt-5 space-y-5 flex-1 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-bold tabular-nums text-foreground">
                    ${billing.monthlyPriceUsd.toLocaleString()}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    /mo · Billed {billing.billingCycle}
                  </span>
                </div>

                <div className="rounded-md border border-border bg-muted/30 p-3.5 space-y-2">
                  {billing.paymentMethodLast4 ? (
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground flex items-center gap-1.5">
                        <CreditCard className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
                        <span>
                          {billing.paymentMethodBrand || "Card"} ending in{" "}
                          <span className="font-mono font-semibold">
                            {billing.paymentMethodLast4}
                          </span>
                        </span>
                      </span>
                      {billing.paymentMethodExpiry && (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          Exp {billing.paymentMethodExpiry}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-muted-foreground flex items-center gap-1.5">
                        <CreditCard className="h-3.5 w-3.5" />
                        <span>No payment method on file</span>
                      </span>
                    </div>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    {billing.billingEmail ? (
                      <>
                        Receipts sent to{" "}
                        <span className="font-mono text-foreground">
                          {billing.billingEmail}
                        </span>
                      </>
                    ) : (
                      "Add a billing email when configuring payment details."
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  {[
                    "24/7 RAG Deflection",
                    "Slack Escalation Sync",
                    "Custom BYOK LLM Keys",
                    "SOC 2 & PII Redaction",
                  ].map((entitlement) => (
                    <div
                      key={entitlement}
                      className="flex items-center gap-1.5 text-xs text-muted-foreground"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary dark:text-[#D18B9F]" />
                      <span className="truncate">{entitlement}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setUpgradeOpen(true)}
                  className="flex-1"
                >
                  Upgrade Plan
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPaymentOpen(true)}
                  className="flex-1"
                >
                  Manage Payment Method
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-base">
                Usage Quota & API Consumption
              </CardTitle>
              <CardDescription>
                Real-time monthly meter allocation across AI queries, vector
                indexing, Slack seats, and automation runs.
              </CardDescription>
            </CardHeader>

            <CardContent className="pt-5 space-y-5">
              {quotas.map((q) => {
                const pct =
                  q.limit > 0
                    ? Math.min(100, Math.round((q.used / q.limit) * 100))
                    : 0;
                return (
                  <div key={q.label} className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-foreground">
                          {q.label}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {q.hint}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs tabular-nums text-foreground">
                          {q.usedLabel} / {q.limitLabel}
                        </span>
                        <span className="rounded border border-primary/25 bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-primary dark:text-[#E5B8C4]">
                          {pct}%
                        </span>
                      </div>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Billing & Invoice History */}
      <Card>
        <CardHeader className="border-b border-border py-4 px-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">
              Billing & Invoice History
            </CardTitle>
            <CardDescription>
              Download official statements and tax receipts for{" "}
              {billing.billingEmail}.
            </CardDescription>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {billing.invoices.length} statements archived
          </span>
        </CardHeader>

        <CardContent className="p-0">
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
                      No billing statements archived yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <UpgradePlanModal open={upgradeOpen} onOpenChange={setUpgradeOpen} />
      <ManagePaymentModal open={paymentOpen} onOpenChange={setPaymentOpen} />
    </div>
  );
}
