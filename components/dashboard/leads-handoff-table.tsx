"use client";

import * as React from "react";
import Link from "next/link";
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
import { useContacts } from "@/hooks/use-crm-data";
import type { ContactLead, LeadHandoffStatus } from "@/types/crm";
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

interface LeadsHandoffTableProps {
  onSelectLead: (lead: ContactLead) => void;
}

const STATUS_BADGE_MAP: Record<LeadHandoffStatus, string> = {
  Qualified: "bg-primary/12 text-primary dark:bg-primary/25 dark:text-[#E5B8C4]",
  "In Progress": "bg-muted text-foreground",
  Escalated: "bg-amber-500/12 text-amber-700 dark:text-amber-400",
  "Auto-Resolved":
    "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
};

export function LeadsHandoffTable({ onSelectLead }: LeadsHandoffTableProps) {
  const { data: contacts } = useContacts();
  const [statusFilter, setStatusFilter] = React.useState<
    "All" | LeadHandoffStatus
  >("All");
  const [globalFilter, setGlobalFilter] = React.useState("");
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "leadScore", desc: true },
  ]);

  const filteredByStatus = React.useMemo(() => {
    if (statusFilter === "All") return contacts;
    return contacts.filter((c) => c.handoffStatus === statusFilter);
  }, [contacts, statusFilter]);

  const columns = React.useMemo<LegacyColumnDef<ContactLead>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Lead",
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-primary/12 text-[11px] font-semibold text-primary dark:bg-primary/25 dark:text-[#E5B8C4]">
              {row.original.initials}
            </span>
            <div className="min-w-0">
              <div className="font-medium text-foreground truncate">
                {row.original.name}
              </div>
              <div className="text-xs text-muted-foreground truncate">
                {row.original.title}
              </div>
            </div>
          </div>
        ),
      },
      {
        accessorKey: "company",
        header: "Company",
        cell: ({ row }) => (
          <div className="min-w-0">
            <div className="font-medium text-foreground truncate">
              {row.original.company}
            </div>
            <div className="text-xs text-muted-foreground truncate">
              {row.original.channel}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "email",
        header: "Contact",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground truncate block max-w-[190px]">
            {row.original.email}
          </span>
        ),
      },
      {
        accessorKey: "leadScore",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span>Lead Score</span>
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
            {row.original.leadScore}
          </span>
        ),
      },
      {
        accessorKey: "handoffStatus",
        header: "Status",
        cell: ({ row }) => (
          <span
            className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
              STATUS_BADGE_MAP[row.original.handoffStatus]
            }`}
          >
            {row.original.handoffStatus}
          </span>
        ),
      },
      {
        accessorKey: "aiAction",
        header: "AI Action",
        cell: ({ row }) => (
          <div className="max-w-[230px] truncate text-xs text-foreground">
            {row.original.aiAction}
          </div>
        ),
      },
      {
        accessorKey: "lastActivity",
        header: () => <div className="text-right">Activity</div>,
        cell: ({ row }) => (
          <div className="text-right text-xs text-muted-foreground whitespace-nowrap tabular-nums">
            {row.original.lastActivity}
          </div>
        ),
      },
    ],
    []
  );

  const table = useLegacyTable({
    data: filteredByStatus,
    columns,
    state: {
      sorting,
      globalFilter,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-border pb-4">
        <div>
          <CardTitle>Recent Qualified Leads & Slack Hand-offs</CardTitle>
          <CardDescription className="mt-1">
            Click any row to inspect AI qualification context and Slack routing
          </CardDescription>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1">
            {(
              [
                "All",
                "Qualified",
                "In Progress",
                "Escalated",
                "Auto-Resolved",
              ] as const
            ).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === status
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-52">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder="Search leads..."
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
                <TableRow
                  key={row.id}
                  onClick={() => onSelectLead(row.original)}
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
                  className="h-28 text-center"
                >
                  {contacts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-2">
                      <p className="text-xs font-medium text-foreground">
                        No leads in this workspace yet
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Add your first lead in CRM Contacts to track scores and Slack hand-offs.
                      </p>
                      <Link
                        href="/crm/contacts"
                        className="mt-1 inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
                      >
                        Add your first lead
                      </Link>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      No lead hand-offs match your current filter.
                    </span>
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
          <span className="tabular-nums">
            Showing {table.getRowModel().rows.length} of {contacts.length} leads
          </span>
          <Link
            href="/crm/contacts"
            className="font-medium text-primary dark:text-[#D18B9F] hover:underline"
          >
            View full CRM Contacts
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
