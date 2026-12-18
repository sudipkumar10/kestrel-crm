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
  getFilteredRowModel,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";
import { ArrowUpDown, Search } from "lucide-react";
import type { ChannelMetric } from "@/types/crm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ChannelPerformanceTableProps {
  channels: ChannelMetric[];
}

const STATUS_STYLE: Record<ChannelMetric["status"], string> = {
  Optimal: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  Monitoring: "bg-amber-500/12 text-amber-700 dark:text-amber-400",
  "Needs Tuning": "bg-destructive/10 text-destructive",
};

export function ChannelPerformanceTable({
  channels,
}: ChannelPerformanceTableProps) {
  const [statusFilter, setStatusFilter] = React.useState<
    "All" | ChannelMetric["status"]
  >("All");
  const [search, setSearch] = React.useState("");
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "queries", desc: true },
  ]);

  const filteredChannels = React.useMemo(() => {
    if (statusFilter === "All") return channels;
    return channels.filter((c) => c.status === statusFilter);
  }, [channels, statusFilter]);

  const columns = React.useMemo<LegacyColumnDef<ChannelMetric>[]>(
    () => [
      {
        accessorKey: "channel",
        header: "Channel & Segment",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-foreground">
              {row.original.channel}
            </p>
            <p className="text-xs text-muted-foreground">
              {row.original.segment}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "queries",
        header: ({ column }) => (
          <div className="text-right">
            <button
              type="button"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
              className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <span>AI Queries</span>
              <ArrowUpDown className="h-3 w-3" />
            </button>
          </div>
        ),
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs tabular-nums">
            {row.original.queries.toLocaleString()}
          </div>
        ),
      },
      {
        accessorKey: "leadsCaptured",
        header: ({ column }) => (
          <div className="text-right">
            <button
              type="button"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
              className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <span>Leads</span>
              <ArrowUpDown className="h-3 w-3" />
            </button>
          </div>
        ),
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs tabular-nums">
            {row.original.leadsCaptured.toLocaleString()}
          </div>
        ),
      },
      {
        accessorKey: "conversionRatePct",
        header: ({ column }) => (
          <div className="text-right">
            <button
              type="button"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
              className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <span>Conversion</span>
              <ArrowUpDown className="h-3 w-3" />
            </button>
          </div>
        ),
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-medium tabular-nums text-primary dark:text-[#D18B9F]">
            {row.original.conversionRatePct}%
          </div>
        ),
      },
      {
        accessorKey: "aiResolutionPct",
        header: () => <div className="text-right">Resolution</div>,
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs tabular-nums">
            {row.original.aiResolutionPct}%
          </div>
        ),
      },
      {
        accessorKey: "avgResponseSec",
        header: () => <div className="text-right">Avg Response</div>,
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs tabular-nums text-muted-foreground">
            {row.original.avgResponseSec}s
          </div>
        ),
      },
      {
        accessorKey: "escalations",
        header: () => <div className="text-right">Escalations</div>,
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs tabular-nums text-muted-foreground">
            {row.original.escalations}
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: () => <div className="text-right">Health</div>,
        cell: ({ row }) => (
          <div className="text-right">
            <span
              className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                STATUS_STYLE[row.original.status]
              }`}
            >
              {row.original.status}
            </span>
          </div>
        ),
      },
    ],
    []
  );

  const table = useLegacyTable({
    data: filteredChannels,
    columns,
    state: {
      sorting,
      globalFilter: search,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setSearch,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-border pb-4">
        <div>
          <CardTitle>Detailed Channel & Agent Performance</CardTitle>
          <CardDescription className="mt-1">
            Sortable channel telemetry, lead conversion efficiency, and AI
            agent SLA compliance
          </CardDescription>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1">
            {(["All", "Optimal", "Monitoring", "Needs Tuning"] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === st
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>

          <div className="relative w-full sm:w-52">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter channels..."
              className="h-8 pl-8 text-xs"
            />
          </div>
        </div>
      </CardHeader>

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
                  No channels match your current filter.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
