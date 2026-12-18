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
  Mail,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useBillingSummary, useTeamMembers } from "@/hooks/use-crm-data";
import { useRemoveTeamMemberMutation } from "@/hooks/use-crm-mutations";
import { toast } from "@/stores/toast-store";
import { useUiStore } from "@/stores/ui-store";
import type { TeamMember, TeamRole } from "@/types/crm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  KpiGridSkeleton,
  QueryErrorBanner,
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
import {
  InviteEditMemberModal,
  RolePermissionsMatrixModal,
} from "./team-modals";

const ROLE_FILTERS: ("All Roles" | TeamRole)[] = [
  "All Roles",
  "Super Admin",
  "Team Admin",
  "Sales Manager",
  "AI Engineer",
  "Support Agent",
];

const STATUS_FILTERS: ("All" | "Active" | "Pending")[] = [
  "All",
  "Active",
  "Pending",
];

export function TeamView() {
  const {
    data: members,
    isLoading,
    isError,
    error,
    refetch,
  } = useTeamMembers();
  const { data: billing } = useBillingSummary();
  const removeMemberMutation = useRemoveTeamMemberMutation();

  const setInviteOpen = useUiStore((s) => s.setInviteMemberModalOpen);
  const setEditingTeamMemberId = useUiStore((s) => s.setEditingTeamMemberId);
  const setRoleMatrixOpen = useUiStore((s) => s.setRoleMatrixModalOpen);

  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<"All Roles" | TeamRole>(
    "All Roles"
  );
  const [statusFilter, setStatusFilter] = React.useState<
    "All" | "Active" | "Pending"
  >("All");
  const [sorting, setSorting] = React.useState<SortingState>([]);

  const summary = React.useMemo(() => {
    const activeAdmins = members.filter(
      (m) =>
        m.status === "Active" &&
        (m.role === "Super Admin" || m.role === "Team Admin")
    ).length;
    const agents = members.filter(
      (m) =>
        m.role === "Sales Manager" ||
        m.role === "Support Agent" ||
        m.role === "AI Engineer"
    ).length;
    const pending = members.filter((m) => m.status === "Pending").length;
    return {
      totalSeats: members.length,
      seatLimit: billing.seatsLimit,
      activeAdmins,
      agents,
      pending,
    };
  }, [members, billing.seatsLimit]);

  const filteredMembers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter !== "All Roles" && m.role !== roleFilter) return false;
      if (statusFilter !== "All" && m.status !== statusFilter) return false;
      if (q) {
        const hay = `${m.name} ${m.email} ${m.role} ${m.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [members, roleFilter, statusFilter, search]);

  const handleResendInvite = React.useCallback((m: TeamMember) => {
    toast.info(
      "Invitation reminder sent",
      `Workspace invite reminder queued for ${m.email}.`
    );
  }, []);

  const handleRevoke = React.useCallback(
    (m: TeamMember) => {
      removeMemberMutation.mutate(m.id);
    },
    [removeMemberMutation]
  );

  const columns = React.useMemo<LegacyColumnDef<TeamMember>[]>(
    () => [
      {
        accessorKey: "name",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <span>Member & Role</span>
            <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => {
          const m = row.original;
          return (
            <div className="flex items-center gap-2.5 min-w-[210px]">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/12 text-xs font-semibold text-primary dark:bg-primary/25 dark:text-[#E5B8C4]">
                {m.initials}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-xs font-semibold text-foreground truncate">
                    {m.name}
                  </p>
                  <span className="rounded border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary dark:text-[#E5B8C4] whitespace-nowrap">
                    {m.role}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  {m.department}
                </p>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "email",
        header: "Email",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground whitespace-nowrap">
            {row.original.email}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const st = row.original.status;
          return (
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                st === "Active"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
              }`}
            >
              {st}
            </span>
          );
        },
      },
      {
        accessorKey: "lastActive",
        header: "Last Active",
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap">
            {row.original.lastActive}
          </span>
        ),
      },
      {
        id: "moduleAccess",
        header: "Module Access",
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1 max-w-[260px]">
            {row.original.moduleAccess.map((mod) => (
              <span
                key={mod}
                className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-foreground whitespace-nowrap"
              >
                {mod}
              </span>
            ))}
          </div>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const m = row.original;
          return (
            <div className="flex items-center justify-end gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setEditingTeamMemberId(m.id)}
                className="h-7 px-2 text-xs"
              >
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </Button>
              {m.status === "Pending" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleResendInvite(m)}
                  className="h-7 px-2 text-xs"
                >
                  <Mail className="h-3 w-3" />
                  <span>Resend</span>
                </Button>
              )}
              <button
                type="button"
                onClick={() => handleRevoke(m)}
                disabled={m.role === "Super Admin" || removeMemberMutation.isPending}
                aria-label={`Remove ${m.name}`}
                title={
                  m.role === "Super Admin"
                    ? "Super Admin cannot be removed"
                    : `Revoke ${m.name}`
                }
                className="flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-destructive hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        },
      },
    ],
    [
      handleResendInvite,
      handleRevoke,
      removeMemberMutation.isPending,
      setEditingTeamMemberId,
    ]
  );

  const table = useLegacyTable({
    data: filteredMembers,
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
            ADMIN · Access Control & RBAC
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Team & Roles
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage workspace seats, role-based access policies, and pending
            team invitations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRoleMatrixOpen(true)}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
            <span>Role Permissions Matrix</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setInviteOpen(true)}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Invite Team Member</span>
          </Button>
        </div>
      </div>

      {isError && (
        <QueryErrorBanner
          title="Unable to load workspace members"
          error={error}
          onRetry={() => void refetch()}
        />
      )}

      {/* 4 Summary Cards */}
      {isLoading ? (
        <KpiGridSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardContent className="p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Total Seats Used</span>
                <Users className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
              </div>
              <p className="font-mono text-2xl font-bold tabular-nums text-foreground">
                {summary.totalSeats} / {summary.seatLimit}
              </p>
              <p className="text-xs text-muted-foreground">
                {Math.max(0, summary.seatLimit - summary.totalSeats)} seats
                remaining on {billing.planName}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-1.5">
              <p className="text-xs text-muted-foreground">Active Admins</p>
              <p className="font-mono text-2xl font-bold tabular-nums text-foreground">
                {summary.activeAdmins}
              </p>
              <p className="text-xs text-muted-foreground">
                Super Admin & Team Admin seats
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-1.5">
              <p className="text-xs text-muted-foreground">
                Support & Sales Agents
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums text-foreground">
                {summary.agents}
              </p>
              <p className="text-xs text-muted-foreground">
                Sales Managers, AI Engineers & Support
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-1.5">
              <p className="text-xs text-muted-foreground">
                Pending Invitations
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums text-foreground">
                {summary.pending}
              </p>
              <p className="text-xs text-muted-foreground">
                Awaiting workspace SSO sign-in
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Team Table */}
      <Card>
        <CardHeader className="border-b border-border py-4 px-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <CardTitle className="text-base">
              Team Members & Permissions
            </CardTitle>
            <CardDescription>
              Filter by RBAC role or invitation status and adjust module-level
              access.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email..."
                className="h-8 pl-8 text-xs"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) =>
                setRoleFilter(e.target.value as "All Roles" | TeamRole)
              }
              aria-label="Filter by role"
              className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
            >
              {ROLE_FILTERS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 rounded-md border border-border bg-background p-0.5">
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    statusFilter === st
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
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
                      className="h-24 text-center text-xs text-muted-foreground"
                    >
                      No team members match your active filters.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <InviteEditMemberModal />
      <RolePermissionsMatrixModal />
    </div>
  );
}
