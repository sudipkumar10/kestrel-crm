"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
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
import {
  ArrowUpDown,
  Download,
  MoreHorizontal,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { useContacts, useConversations } from "@/hooks/use-crm-data";
import {
  useBatchUpdateContactStageMutation,
  useDeleteLeadsMutation,
  useUpdateContactStageMutation,
} from "@/hooks/use-crm-mutations";
import { useUiStore } from "@/stores/ui-store";
import { toast } from "@/stores/toast-store";
import { downloadCsvFile } from "@/lib/export-report";
import type { ContactLead, DealStage } from "@/types/crm";
import { QueryErrorBanner, TableRowsSkeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ContactDetailDrawer } from "./contact-detail-drawer";
import { NewLeadDialog } from "./new-lead-dialog";

const PIPELINE_STAGES: DealStage[] = [
  "New Lead",
  "Qualified",
  "Proposal Sent",
  "Negotiation",
  "Closed Won",
];

type ViewTab =
  | "All Contacts"
  | "Qualified Leads"
  | "Active Deals"
  | "Pipeline Stages";

const VIEW_TABS: ViewTab[] = [
  "All Contacts",
  "Qualified Leads",
  "Active Deals",
  "Pipeline Stages",
];

export function ContactsView() {
  const router = useRouter();
  const {
    data: contacts,
    isLoading: contactsLoading,
    isError: contactsError,
    error: contactsErrorObj,
    refetch: refetchContacts,
  } = useContacts();
  const { data: threads } = useConversations();
  const updateStageMutation = useUpdateContactStageMutation();
  const batchStageMutation = useBatchUpdateContactStageMutation();
  const deleteLeadsMutation = useDeleteLeadsMutation();

  const setActiveCrmModal = useUiStore((s) => s.setActiveCrmModal);
  const setSelectedInboxThreadId = useUiStore(
    (s) => s.setSelectedInboxThreadId
  );
  const filterDrawerOpen = useUiStore((s) => s.contactsFilterDrawerOpen);
  const setFilterDrawerOpen = useUiStore(
    (s) => s.setContactsFilterDrawerOpen
  );

  const [viewTab, setViewTab] = React.useState<ViewTab>("All Contacts");
  const [search, setSearch] = React.useState("");
  const [ownerFilter, setOwnerFilter] = React.useState("All");
  const [stageFilter, setStageFilter] = React.useState<"All" | DealStage>("All");
  const [scoreMin, setScoreMin] = React.useState<number>(0);
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "leadScore", desc: true },
  ]);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [activeLeadId, setActiveLeadId] = React.useState<string | null>(null);

  const owners = React.useMemo(
    () => ["All", ...Array.from(new Set(contacts.map((c) => c.owner)))],
    [contacts]
  );

  const filteredContacts = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (viewTab === "Qualified Leads" && c.leadScore < 80) return false;
      if (viewTab === "Active Deals" && c.dealStage === "Closed Won")
        return false;
      if (
        viewTab === "Pipeline Stages" &&
        c.dealStage === "New Lead"
      )
        return false;
      if (ownerFilter !== "All" && c.owner !== ownerFilter) return false;
      if (stageFilter !== "All" && c.dealStage !== stageFilter) return false;
      if (c.leadScore < scoreMin) return false;
      if (q) {
        const hay = `${c.name} ${c.title} ${c.company} ${c.email} ${c.aiAction}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [contacts, viewTab, ownerFilter, stageFilter, scoreMin, search]);

  const stageSummary = React.useMemo(() => {
    const total = contacts.length || 1;
    return PIPELINE_STAGES.map((stage) => {
      const items = contacts.filter((c) => c.dealStage === stage);
      const value = items.reduce((sum, c) => sum + c.estimatedValue, 0);
      const pct = Math.round((items.length / total) * 100);
      return { stage, count: items.length, value, pct };
    });
  }, [contacts]);

  const activeLead = React.useMemo(
    () => contacts.find((c) => c.id === activeLeadId) ?? null,
    [contacts, activeLeadId]
  );

  const allVisibleSelected =
    filteredContacts.length > 0 &&
    filteredContacts.every((c) => selectedIds.includes(c.id));

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(filteredContacts.map((c) => c.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([
        ...selectedIds,
        ...filteredContacts.map((c) => c.id),
      ]);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBatchStage = (newStage: DealStage) => {
    if (selectedIds.length === 0) return;
    batchStageMutation.mutate({ ids: selectedIds, dealStage: newStage });
    setSelectedIds([]);
  };

  const handleBatchDelete = () => {
    if (selectedIds.length === 0) return;
    deleteLeadsMutation.mutate(selectedIds);
    setSelectedIds([]);
  };

  const handleExportCsv = (rowsToExport: ContactLead[]) => {
    downloadCsvFile(
      "kestrel-contacts-leads.csv",
      [
        "Name",
        "Title",
        "Company",
        "Email",
        "Phone",
        "Lead Score",
        "Deal Stage",
        "Estimated ARR",
        "Owner",
        "AI Status",
        "Last Activity",
      ],
      rowsToExport.map((c) => [
        c.name,
        c.title,
        c.company,
        c.email,
        c.phone,
        c.leadScore,
        c.dealStage,
        c.estimatedValue,
        c.owner,
        c.aiStatus,
        c.lastActivity,
      ])
    );
    toast.success("Contacts CSV exported", `${rowsToExport.length} rows downloaded.`);
  };

  const columns = React.useMemo<LegacyColumnDef<ContactLead>[]>(
    () => [
      {
        id: "select",
        header: () => (
          <input
            type="checkbox"
            checked={allVisibleSelected}
            onChange={toggleAllVisible}
            aria-label="Select all visible contacts"
            className="h-3.5 w-3.5 rounded border-border accent-[#713B4B] cursor-pointer"
          />
        ),
        cell: ({ row }) => (
          <div onClick={(e) => e.stopPropagation()}>
            <input
              type="checkbox"
              checked={selectedIds.includes(row.original.id)}
              onChange={() => toggleRow(row.original.id)}
              aria-label={`Select ${row.original.name}`}
              className="h-3.5 w-3.5 rounded border-border accent-[#713B4B] cursor-pointer"
            />
          </div>
        ),
      },
      {
        accessorKey: "name",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span>Contact Name & Title</span>
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5 min-w-[190px]">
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
          <div className="min-w-[140px]">
            <div className="font-medium text-foreground truncate">
              {row.original.company}
            </div>
            <div className="text-xs text-muted-foreground truncate">
              {row.original.niche}
            </div>
          </div>
        ),
      },
      {
        id: "contactDetails",
        header: "Contact Details",
        cell: ({ row }) => (
          <div className="min-w-[170px] space-y-0.5">
            <div className="text-xs text-foreground truncate">
              {row.original.email}
            </div>
            <div className="font-mono text-[11px] tabular-nums text-muted-foreground">
              {row.original.phone}
            </div>
          </div>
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
        cell: ({ row }) => {
          const score = row.original.leadScore;
          const tone =
            score >= 85
              ? "bg-primary/12 text-primary border-primary/25 dark:bg-primary/25 dark:text-[#E5B8C4]"
              : score >= 75
              ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-400"
              : "bg-muted text-muted-foreground border-border";
          return (
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${tone}`}
            >
              {score}
            </span>
          );
        },
      },
      {
        accessorKey: "dealStage",
        header: "Deal Stage",
        cell: ({ row }) => {
          const st = row.original.dealStage;
          const badgeStyle =
            st === "Closed Won"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
              : st === "Negotiation"
              ? "border-primary/30 bg-primary/10 text-primary dark:text-[#E5B8C4]"
              : "border-border bg-muted/50 text-foreground";
          return (
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${badgeStyle}`}
            >
              {st}
            </span>
          );
        },
      },
      {
        accessorKey: "estimatedValue",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="ml-auto flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span>Est. Value</span>
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-semibold tabular-nums text-foreground">
            ${row.original.estimatedValue.toLocaleString()}
          </div>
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
        accessorKey: "aiStatus",
        header: "AI Activity / Status",
        cell: ({ row }) => {
          const s = row.original.aiStatus;
          const color =
            s === "Booked Meeting" || s === "Resolved"
              ? "text-emerald-700 dark:text-emerald-400"
              : s === "Escalated to Human"
              ? "text-amber-700 dark:text-amber-400"
              : "text-primary dark:text-[#D18B9F]";
          return (
            <div className="min-w-[175px] max-w-[220px]">
              <p className={`text-xs font-medium ${color}`}>{s}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {row.original.aiAction}
              </p>
            </div>
          );
        },
      },
      {
        accessorKey: "lastActivity",
        header: "Last Activity",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {row.original.lastActivity}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const lead = row.original;
          const thread = threads.find((t) => t.contactId === lead.id);
          return (
            <div
              className="flex justify-end"
              onClick={(e) => e.stopPropagation()}
            >
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Actions for ${lead.name}`}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel>Lead Actions</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setActiveLeadId(lead.id)}>
                    Inspect Lead Detail
                  </DropdownMenuItem>
                  {thread && (
                    <DropdownMenuItem
                      onClick={() => {
                        setSelectedInboxThreadId(thread.id);
                        router.push("/crm/inbox");
                      }}
                    >
                      Open Inbox Thread
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() =>
                      updateStageMutation.mutate({
                        contactId: lead.id,
                        dealStage: "Qualified",
                      })
                    }
                  >
                    Mark as Qualified
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => deleteLeadsMutation.mutate([lead.id])}
                  >
                    Delete Lead
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allVisibleSelected, selectedIds, threads]
  );

  const table = useLegacyTable({
    data: filteredContacts,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-primary dark:text-[#D18B9F]">
            CRM · Lead Directory
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Contacts & Leads
          </h1>
          <p className="text-sm text-muted-foreground">
            AI-captured prospects, qualification scores, pipeline ownership, and
            one-click follow-up handoffs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleExportCsv(filteredContacts)}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setActiveCrmModal("new-lead")}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Lead</span>
          </Button>
        </div>
      </div>

      {contactsError && (
        <QueryErrorBanner
          title="Could not load workspace contacts"
          error={contactsErrorObj}
          onRetry={() => void refetchContacts()}
        />
      )}

      {/* Compact Pipeline Stage Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {stageSummary.map((item) => {
          const isActive = stageFilter === item.stage;
          return (
            <button
              key={item.stage}
              type="button"
              onClick={() =>
                setStageFilter((prev) =>
                  prev === item.stage ? "All" : item.stage
                )
              }
              className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                isActive
                  ? "border-primary bg-primary/6 dark:bg-primary/15"
                  : "border-border bg-card hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground truncate">
                  {item.stage}
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                  {item.count}
                </span>
              </div>
              <p className="mt-1 font-display text-base font-bold tabular-nums text-foreground">
                ${(item.value / 1000).toFixed(0)}k
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${Math.max(8, item.pct)}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      <Card>
        <CardHeader className="space-y-3 border-b border-border pb-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            {/* View Tabs */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1 w-fit">
              {VIEW_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setViewTab(tab)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    viewTab === tab
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Search + Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search contact, company, email..."
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <button
                type="button"
                onClick={() => setFilterDrawerOpen(!filterDrawerOpen)}
                className="inline-flex sm:hidden h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Filters</span>
              </button>

              <div
                className={`${
                  filterDrawerOpen ? "flex" : "hidden sm:flex"
                } flex-wrap items-center gap-2 w-full sm:w-auto`}
              >
                <select
                  value={ownerFilter}
                  onChange={(e) => setOwnerFilter(e.target.value)}
                  aria-label="Filter by owner"
                  className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {owners.map((o) => (
                    <option key={o} value={o}>
                      {o === "All" ? "All Owners" : o}
                    </option>
                  ))}
                </select>

                <select
                  value={stageFilter}
                  onChange={(e) =>
                    setStageFilter(e.target.value as "All" | DealStage)
                  }
                  aria-label="Filter by stage"
                  className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="All">All Stages</option>
                  {PIPELINE_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <select
                  value={scoreMin}
                  onChange={(e) => setScoreMin(Number(e.target.value))}
                  aria-label="Filter by lead score threshold"
                  className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value={0}>Score: All</option>
                  <option value={85}>Score 85+ (Hot)</option>
                  <option value={75}>Score 75+ (Warm)</option>
                  <option value={60}>Score 60+</option>
                </select>
              </div>
            </div>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/30 bg-primary/8 px-3.5 py-2 dark:bg-primary/15">
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <span className="font-mono font-semibold tabular-nums text-primary dark:text-[#E5B8C4]">
                  {selectedIds.length} selected
                </span>
                <span className="text-muted-foreground">·</span>
                <span>Batch actions:</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleBatchStage("Qualified")}
                >
                  Move to Qualified
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleBatchStage("Proposal Sent")}
                >
                  Move to Proposal Sent
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    handleExportCsv(
                      contacts.filter((c) => selectedIds.includes(c.id))
                    )
                  }
                >
                  Export Selected
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  onClick={handleBatchDelete}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </Button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="rounded p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label="Clear selection"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </CardHeader>

        <CardContent className="p-0">
          {contactsLoading ? (
            <TableRowsSkeleton rows={6} cols={7} />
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
                  <TableRow
                    key={row.id}
                    onClick={() => setActiveLeadId(row.original.id)}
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
                    className="h-32 text-center"
                  >
                    {contacts.length === 0 ? (
                      <div className="flex flex-col items-center justify-center gap-2 py-2">
                        <p className="text-sm font-medium text-foreground">
                          No leads yet
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Add your first contact or lead to start building your CRM pipeline.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          className="mt-1"
                          onClick={() => setActiveCrmModal("new-lead")}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add your first lead</span>
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        No contacts match your active filters. Try clearing stage or
                        score constraints.
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          )}
        </CardContent>
      </Card>

      <ContactDetailDrawer
        key={activeLead?.id ?? "none"}
        lead={activeLead}
        onClose={() => setActiveLeadId(null)}
      />
      <NewLeadDialog />
    </div>
  );
}
