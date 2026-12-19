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
  Bot,
  Download,
  Kanban,
  List,
  Plus,
  Search,
} from "lucide-react";
import { useDeals } from "@/hooks/use-crm-data";
import { useMoveDealMutation } from "@/hooks/use-crm-mutations";
import { useUiStore } from "@/stores/ui-store";
import { toast } from "@/stores/toast-store";
import { downloadCsvFile } from "@/lib/export-report";
import type { DealItem, DealStage } from "@/types/crm";
import { KpiGridSkeleton, QueryErrorBanner, TableRowsSkeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DealsKanban, PIPELINE_STAGES } from "./deals-kanban";
import { DealDetailDrawer } from "./deal-detail-drawer";
import { NewDealDialog } from "./new-deal-dialog";

const STAGE_PROBABILITY: Record<DealStage, number> = {
  "New Lead": 20,
  Qualified: 45,
  "Proposal Sent": 65,
  Negotiation: 85,
  "Closed Won": 100,
};

type ValueTier = "all" | "100k+" | "50k-99k" | "<50k";

export function DealsView() {
  const {
    data: deals,
    isLoading: dealsLoading,
    isError: dealsError,
    error: dealsErrorObj,
    refetch: refetchDeals,
  } = useDeals();
  const moveDealMutation = useMoveDealMutation();

  const dealsViewMode = useUiStore((s) => s.dealsViewMode);
  const setDealsViewMode = useUiStore((s) => s.setDealsViewMode);
  const setActiveCrmModal = useUiStore((s) => s.setActiveCrmModal);

  const [search, setSearch] = React.useState("");
  const [ownerFilter, setOwnerFilter] = React.useState("All");
  const [nicheFilter, setNicheFilter] = React.useState("All");
  const [valueTier, setValueTier] = React.useState<ValueTier>("all");
  const [selectedDealId, setSelectedDealId] = React.useState<string | null>(
    null
  );
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "value", desc: true },
  ]);

  const owners = React.useMemo(
    () => ["All", ...Array.from(new Set(deals.map((d) => d.owner)))],
    [deals]
  );

  const niches = React.useMemo(
    () => ["All", ...Array.from(new Set(deals.map((d) => d.niche)))],
    [deals]
  );

  const filteredDeals = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return deals.filter((d) => {
      if (ownerFilter !== "All" && d.owner !== ownerFilter) return false;
      if (nicheFilter !== "All" && d.niche !== nicheFilter) return false;
      if (valueTier === "100k+" && d.value < 100000) return false;
      if (valueTier === "50k-99k" && (d.value < 50000 || d.value >= 100000))
        return false;
      if (valueTier === "<50k" && d.value >= 50000) return false;
      if (q) {
        const hay = `${d.title} ${d.company} ${d.contactName} ${d.niche}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deals, ownerFilter, nicheFilter, valueTier, search]);

  const metrics = React.useMemo(() => {
    const totalPipeline = filteredDeals.reduce((sum, d) => sum + d.value, 0);
    const weightedPipeline = filteredDeals.reduce(
      (sum, d) => sum + Math.round((d.value * d.probability) / 100),
      0
    );
    const closedWonDeals = filteredDeals.filter(
      (d) => d.stage === "Closed Won"
    );
    const closedWonValue = closedWonDeals.reduce((sum, d) => sum + d.value, 0);
    const aiDeals = filteredDeals.filter((d) => d.aiAssisted);
    const aiWinProb =
      aiDeals.length > 0
        ? Math.round(
            aiDeals.reduce((sum, d) => sum + d.probability, 0) / aiDeals.length
          )
        : 0;
    return {
      totalPipeline,
      weightedPipeline,
      closedWonValue,
      closedWonCount: closedWonDeals.length,
      aiWinProb,
      aiCount: aiDeals.length,
    };
  }, [filteredDeals]);

  const handleMoveDeal = React.useCallback(
    (dealId: string, nextStage: DealStage, position?: number) => {
      moveDealMutation.mutate({ dealId, nextStage, position });
    },
    [moveDealMutation]
  );

  const selectedDeal = React.useMemo(
    () => deals.find((d) => d.id === selectedDealId) ?? null,
    [deals, selectedDealId]
  );

  const columns = React.useMemo<LegacyColumnDef<DealItem>[]>(
    () => [
      {
        accessorKey: "title",
        header: "Deal & Account",
        cell: ({ row }) => (
          <div className="min-w-[210px]">
            <p className="font-medium text-foreground">{row.original.title}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.company} · {row.original.niche}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "stage",
        header: "Stage",
        cell: ({ row }) => (
          <div onClick={(e) => e.stopPropagation()}>
            <select
              value={row.original.stage}
              onChange={(e) =>
                handleMoveDeal(row.original.id, e.target.value as DealStage)
              }
              aria-label={`Stage for ${row.original.title}`}
              className="h-7 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            >
              {PIPELINE_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        ),
      },
      {
        accessorKey: "value",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="ml-auto flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span>Value</span>
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-semibold tabular-nums text-foreground">
            ${row.original.value.toLocaleString()}
          </div>
        ),
      },
      {
        accessorKey: "probability",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span>Win Prob.</span>
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-foreground">
            {row.original.probability}%
          </span>
        ),
      },
      {
        accessorKey: "owner",
        header: "Owner",
        cell: ({ row }) => (
          <span className="text-xs text-foreground whitespace-nowrap">
            {row.original.owner}
          </span>
        ),
      },
      {
        accessorKey: "aiAssisted",
        header: "Source",
        cell: ({ row }) =>
          row.original.aiAssisted ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-primary dark:text-[#D18B9F]">
              <Bot className="h-3.5 w-3.5" />
              <span>AI Assisted</span>
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">Direct</span>
          ),
      },
      {
        accessorKey: "closeDate",
        header: "Target Close",
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap">
            {row.original.closeDate}
          </span>
        ),
      },
    ],
    [handleMoveDeal]
  );

  const table = useLegacyTable({
    data: filteredDeals,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const handleExport = () => {
    downloadCsvFile(
      "kestrel-deals-pipeline.csv",
      [
        "Title",
        "Company",
        "Niche",
        "Contact",
        "Stage",
        "Value USD",
        "Probability %",
        "Owner",
        "Target Close",
        "AI Assisted",
      ],
      filteredDeals.map((d) => [
        d.title,
        d.company,
        d.niche,
        d.contactName,
        d.stage,
        d.value,
        d.probability,
        d.owner,
        d.closeDate,
        d.aiAssisted ? "Yes" : "No",
      ])
    );
    toast.success("Pipeline CSV exported");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-primary dark:text-[#D18B9F]">
            CRM · Revenue Pipeline
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Deals Pipeline
          </h1>
          <p className="text-sm text-muted-foreground">
            Drag deals across stages or switch to compact table mode to manage
            weighted ARR and close dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExport}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setActiveCrmModal("new-deal")}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Deal</span>
          </Button>
        </div>
      </div>

      {dealsError && (
        <QueryErrorBanner
          title="Could not load deals pipeline"
          error={dealsErrorObj}
          onRetry={() => void refetchDeals()}
        />
      )}

      {/* Pipeline Summary Strip */}
      {dealsLoading ? (
        <KpiGridSkeleton count={4} />
      ) : (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Total Pipeline
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-foreground">
              ${metrics.totalPipeline.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {filteredDeals.length} opportunities matching filters
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Weighted Pipeline
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-primary dark:text-[#E5B8C4]">
              ${metrics.weightedPipeline.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Stage-probability adjusted ARR
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Closed Won
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              ${metrics.closedWonValue.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {metrics.closedWonCount}{" "}
              {metrics.closedWonCount === 1 ? "contract" : "contracts"} signed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              AI Qualified Win Probability
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-foreground">
              {metrics.aiWinProb}%
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              Across {metrics.aiCount} AI-assisted deals
            </p>
          </CardContent>
        </Card>
      </div>
      )}

      {/* Filter + View Switcher Bar */}
      <Card>
        <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between py-4">
          <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-1 w-fit">
            <button
              type="button"
              onClick={() => setDealsViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                dealsViewMode === "kanban"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              <span>Kanban Board</span>
            </button>
            <button
              type="button"
              onClick={() => setDealsViewMode("table")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                dealsViewMode === "table"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>Compact Table</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-52">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search deal or company..."
                className="h-8 pl-8 text-xs"
              />
            </div>

            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              aria-label="Filter deals by owner"
              className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
            >
              {owners.map((o) => (
                <option key={o} value={o}>
                  {o === "All" ? "All Owners" : o}
                </option>
              ))}
            </select>

            <select
              value={nicheFilter}
              onChange={(e) => setNicheFilter(e.target.value)}
              aria-label="Filter deals by pipeline niche"
              className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
            >
              {niches.map((n) => (
                <option key={n} value={n}>
                  {n === "All" ? "All Niches" : n}
                </option>
              ))}
            </select>

            <select
              value={valueTier}
              onChange={(e) => setValueTier(e.target.value as ValueTier)}
              aria-label="Filter deals by value"
              className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
            >
              <option value="all">All Deal Values</option>
              <option value="100k+">$100k+ Enterprise</option>
              <option value="50k-99k">$50k – $99k</option>
              <option value="<50k">Under $50k</option>
            </select>
          </div>
        </CardHeader>
      </Card>

      {dealsLoading ? (
        <Card>
          <CardContent className="p-0">
            <TableRowsSkeleton rows={5} cols={5} />
          </CardContent>
        </Card>
      ) : deals.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <p className="text-sm font-medium text-foreground">
              No deals in your pipeline yet
            </p>
            <p className="max-w-sm text-xs text-muted-foreground">
              Create your first deal to start tracking opportunities across stages.
            </p>
            <Button
              type="button"
              size="sm"
              className="mt-2"
              onClick={() => setActiveCrmModal("new-deal")}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create your first deal</span>
            </Button>
          </CardContent>
        </Card>
      ) : dealsViewMode === "kanban" ? (
        <DealsKanban
          deals={filteredDeals}
          onMoveDeal={handleMoveDeal}
          onSelectDeal={(deal) => setSelectedDealId(deal.id)}
        />
      ) : (
        <Card>
          <CardContent className="p-0">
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
                    <TableRow
                      key={row.id}
                      onClick={() => setSelectedDealId(row.original.id)}
                      className="cursor-pointer"
                    >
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
                      No deals match your selected filters.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <DealDetailDrawer
        key={selectedDeal?.id ?? "none"}
        deal={selectedDeal}
        onClose={() => setSelectedDealId(null)}
      />
      <NewDealDialog />
    </div>
  );
}
