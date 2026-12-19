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
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  Search,
  User,
  Workflow,
} from "lucide-react";
import { useActivityTimeline, useTasks } from "@/hooks/use-crm-data";
import { useToggleTaskMutation } from "@/hooks/use-crm-mutations";
import { useUiStore } from "@/stores/ui-store";
import type { TaskItem, TaskPriority } from "@/types/crm";
import { KpiGridSkeleton, QueryErrorBanner, TableRowsSkeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { NewTaskDialog } from "./new-task-dialog";

type TaskFilterTab = "All" | "Open" | "Completed" | "Escalation Follow-up";

const FILTER_TABS: TaskFilterTab[] = [
  "All",
  "Open",
  "Completed",
  "Escalation Follow-up",
];

export function TasksView() {
  const {
    data: tasks,
    isLoading: tasksLoading,
    isError: tasksError,
    error: tasksErrorObj,
    refetch: refetchTasks,
  } = useTasks();
  const { data: timeline } = useActivityTimeline();
  const toggleTaskMutation = useToggleTaskMutation();
  const setActiveCrmModal = useUiStore((s) => s.setActiveCrmModal);

  const [filterTab, setFilterTab] = React.useState<TaskFilterTab>("All");
  const [priorityFilter, setPriorityFilter] = React.useState<
    "All" | TaskPriority
  >("All");
  const [assigneeFilter, setAssigneeFilter] = React.useState("All");
  const [search, setSearch] = React.useState("");
  const [sorting, setSorting] = React.useState<SortingState>([]);

  const assignees = React.useMemo(
    () => ["All", ...Array.from(new Set(tasks.map((t) => t.assignee)))],
    [tasks]
  );

  const summary = React.useMemo(() => {
    const dueToday = tasks.filter(
      (t) => t.dueBucket === "Today" && t.status !== "Completed"
    ).length;
    const overdue = tasks.filter(
      (t) => t.dueBucket === "Overdue" && t.status !== "Completed"
    ).length;
    const upcoming = tasks.filter(
      (t) => t.dueBucket === "Upcoming" && t.status !== "Completed"
    ).length;
    const aiActions = tasks.filter((t) => t.aiGenerated).length;
    return { dueToday, overdue, upcoming, aiActions };
  }, [tasks]);

  const filteredTasks = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (filterTab === "Open" && t.status === "Completed") return false;
      if (filterTab === "Completed" && t.status !== "Completed") return false;
      if (
        filterTab === "Escalation Follow-up" &&
        t.type !== "Escalation Review"
      )
        return false;
      if (priorityFilter !== "All" && t.priority !== priorityFilter)
        return false;
      if (assigneeFilter !== "All" && t.assignee !== assigneeFilter)
        return false;
      if (q) {
        const hay = `${t.title} ${t.description} ${t.relatedCompany} ${t.relatedContact} ${t.relatedDeal ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, filterTab, priorityFilter, assigneeFilter, search]);

  const toggleTaskCompletion = React.useCallback(
    (task: TaskItem) => {
      const nextStatus = task.status === "Completed" ? "Open" : "Completed";
      toggleTaskMutation.mutate({ taskId: task.id, nextStatus });
    },
    [toggleTaskMutation]
  );

  const columns = React.useMemo<LegacyColumnDef<TaskItem>[]>(
    () => [
      {
        id: "complete",
        header: "",
        cell: ({ row }) => {
          const isDone = row.original.status === "Completed";
          return (
            <button
              type="button"
              onClick={() => toggleTaskCompletion(row.original)}
              aria-label={`Toggle completion for ${row.original.title}`}
              className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-primary dark:hover:text-[#D18B9F] cursor-pointer"
            >
              {isDone ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Circle className="h-4 w-4" />
              )}
            </button>
          );
        },
      },
      {
        accessorKey: "title",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span>Task</span>
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => {
          const t = row.original;
          const isDone = t.status === "Completed";
          return (
            <div className="min-w-[230px] max-w-[340px] space-y-0.5">
              <div className="flex items-center gap-1.5">
                <p
                  className={`text-sm font-medium ${
                    isDone
                      ? "line-through text-muted-foreground"
                      : "text-foreground"
                  }`}
                >
                  {t.title}
                </p>
                {t.aiGenerated && (
                  <span
                    title="Auto-generated by AI Concierge"
                    className="inline-flex items-center gap-1 rounded border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary dark:text-[#E5B8C4] shrink-0"
                  >
                    <Bot className="h-2.5 w-2.5" />
                    <span>AI</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground line-clamp-1">
                {t.description}
              </p>
            </div>
          );
        },
      },
      {
        accessorKey: "relatedCompany",
        header: "Lead / Deal Context",
        cell: ({ row }) => {
          const t = row.original;
          return (
            <div className="min-w-[160px]">
              <p className="text-xs font-medium text-foreground">
                {t.relatedCompany}
              </p>
              <p className="text-[11px] text-muted-foreground truncate">
                {t.relatedContact}
                {t.relatedDeal ? ` · ${t.relatedDeal}` : ""}
              </p>
            </div>
          );
        },
      },
      {
        accessorKey: "priority",
        header: "Priority",
        cell: ({ row }) => {
          const p = row.original.priority;
          const cls =
            p === "Urgent"
              ? "border-destructive/35 bg-destructive/10 text-destructive"
              : p === "High"
              ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
              : p === "Medium"
              ? "border-primary/30 bg-primary/10 text-primary dark:text-[#E5B8C4]"
              : "border-border bg-muted text-muted-foreground";
          return (
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}
            >
              {p}
            </span>
          );
        },
      },
      {
        accessorKey: "assignee",
        header: "Assignee",
        cell: ({ row }) => (
          <span className="text-xs text-foreground whitespace-nowrap">
            {row.original.assignee}
          </span>
        ),
      },
      {
        accessorKey: "dueDate",
        header: "Due Date",
        cell: ({ row }) => {
          const t = row.original;
          const isOverdue =
            t.dueBucket === "Overdue" && t.status !== "Completed";
          return (
            <div className="whitespace-nowrap">
              <span
                className={`font-mono text-xs tabular-nums ${
                  isOverdue
                    ? "font-semibold text-destructive"
                    : "text-muted-foreground"
                }`}
              >
                {t.dueDate}
              </span>
              {isOverdue && (
                <p className="text-[10px] font-medium text-destructive">
                  Overdue
                </p>
              )}
            </div>
          );
        },
      },
    ],
    [toggleTaskCompletion]
  );

  const table = useLegacyTable({
    data: filteredTasks,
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
            CRM · Follow-up Queue
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Tasks & Activities
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage human follow-ups triggered by AI escalations, deal
            proposals, and onboarding milestones.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => setActiveCrmModal("new-task")}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Task</span>
        </Button>
      </div>

      {tasksError && (
        <QueryErrorBanner
          title="Could not load tasks queue"
          error={tasksErrorObj}
          onRetry={() => void refetchTasks()}
        />
      )}

      {/* Summary Cards */}
      {tasksLoading ? (
        <KpiGridSkeleton count={4} />
      ) : (
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Due Today
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-foreground">
              {summary.dueToday}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Scheduled before end of day
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">Overdue</p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-destructive">
              {summary.overdue}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Requires immediate owner action
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Upcoming Follow-ups
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-foreground">
              {summary.upcoming}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Next 7 days pipeline queue
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">
              AI-Generated Actions
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-primary dark:text-[#E5B8C4]">
              {summary.aiActions}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Auto-queued from inbox handoffs
            </p>
          </CardContent>
        </Card>
      </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Main Task Table */}
        <Card className="xl:col-span-8">
          <CardHeader className="space-y-3 border-b border-border pb-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1 w-fit">
                {FILTER_TABS.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilterTab(tab)}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      filterTab === tab
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-44">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search tasks..."
                    className="h-8 pl-8 text-xs"
                  />
                </div>

                <select
                  value={priorityFilter}
                  onChange={(e) =>
                    setPriorityFilter(e.target.value as "All" | TaskPriority)
                  }
                  aria-label="Filter tasks by priority"
                  className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
                >
                  <option value="All">All Priorities</option>
                  <option value="Urgent">Urgent</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>

                <select
                  value={assigneeFilter}
                  onChange={(e) => setAssigneeFilter(e.target.value)}
                  aria-label="Filter tasks by assignee"
                  className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
                >
                  {assignees.map((a) => (
                    <option key={a} value={a}>
                      {a === "All" ? "All Assignees" : a}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {tasksLoading ? (
              <TableRowsSkeleton rows={5} cols={6} />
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
                      className="h-28 text-center"
                    >
                      {tasks.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-2 py-2">
                          <p className="text-sm font-medium text-foreground">
                            No tasks yet
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Create your first follow-up task to keep deals and escalations on track.
                          </p>
                          <Button
                            type="button"
                            size="sm"
                            className="mt-1"
                            onClick={() => setActiveCrmModal("new-task")}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Create task</span>
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          No tasks match your current filters.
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

        {/* Activity Timeline Feed */}
        <Card className="xl:col-span-4">
          <CardHeader className="border-b border-border py-4 px-5">
            <CardTitle className="text-sm flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
              <span>Activity Timeline</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <div className="space-y-4">
              {timeline.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3 border-b border-border pb-3.5 last:border-b-0 last:pb-0"
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-foreground">
                    {item.actorType === "ai" ? (
                      <Bot className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
                    ) : item.actorType === "system" ? (
                      <Workflow className="h-3.5 w-3.5 text-muted-foreground" />
                    ) : (
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                  </span>

                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs text-foreground leading-snug">
                      <span className="font-semibold">{item.actor}</span>{" "}
                      <span className="text-muted-foreground">
                        {item.action}
                      </span>
                    </p>
                    <p className="text-xs font-medium text-primary dark:text-[#D18B9F] truncate">
                      {item.target}
                    </p>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {item.detail}
                    </p>
                    <p className="text-[11px] text-muted-foreground/80">
                      {item.timestamp}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <NewTaskDialog />
    </div>
  );
}
