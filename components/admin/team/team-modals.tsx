"use client";

import * as React from "react";
import { Check, ShieldCheck, UserPlus, X } from "lucide-react";
import { useTeamMembers } from "@/hooks/use-crm-data";
import {
  useInviteTeamMemberMutation,
  useUpdateTeamMemberMutation,
} from "@/hooks/use-crm-mutations";
import { useUiStore } from "@/stores/ui-store";
import type { ModulePermission, TeamMember, TeamRole } from "@/types/crm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const ALL_ROLES: TeamRole[] = [
  "Super Admin",
  "Team Admin",
  "Sales Manager",
  "AI Engineer",
  "Support Agent",
];

const ALL_MODULES: ModulePermission[] = [
  "CRM",
  "Knowledge Base",
  "Slack",
  "n8n Workflows",
  "Analytics",
  "Admin & Billing",
];

const ROLE_DEFAULT_MODULES: Record<TeamRole, ModulePermission[]> = {
  "Super Admin": [...ALL_MODULES],
  "Team Admin": ["CRM", "Knowledge Base", "Slack", "Admin & Billing"],
  "Sales Manager": ["CRM", "Slack", "Analytics"],
  "AI Engineer": ["Knowledge Base", "n8n Workflows", "Slack", "Analytics"],
  "Support Agent": ["CRM", "Knowledge Base", "Slack"],
};

export function InviteEditMemberModal() {
  const { data: members } = useTeamMembers();
  const inviteOpen = useUiStore((s) => s.inviteMemberModalOpen);
  const setInviteOpen = useUiStore((s) => s.setInviteMemberModalOpen);
  const editingId = useUiStore((s) => s.editingTeamMemberId);
  const setEditingId = useUiStore((s) => s.setEditingTeamMemberId);

  const editingMember = React.useMemo(
    () => members.find((m) => m.id === editingId) ?? null,
    [members, editingId]
  );

  const open = inviteOpen || !!editingMember;
  const closeAll = () => {
    setInviteOpen(false);
    setEditingId(null);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && closeAll()}>
      <DialogContent className="max-w-lg">
        {open && (
          <InviteEditMemberBody
            key={editingMember ? editingMember.id : "invite-new"}
            existing={editingMember}
            onClose={closeAll}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function InviteEditMemberBody({
  existing,
  onClose,
}: {
  existing: TeamMember | null;
  onClose: () => void;
}) {
  const inviteMutation = useInviteTeamMemberMutation();
  const updateMutation = useUpdateTeamMemberMutation();
  const isEdit = !!existing;
  const isPending = inviteMutation.isPending || updateMutation.isPending;

  const [name, setName] = React.useState(existing?.name ?? "");
  const [email, setEmail] = React.useState(existing?.email ?? "");
  const [department, setDepartment] = React.useState(
    existing?.department ?? "Enterprise Sales"
  );
  const [role, setRole] = React.useState<TeamRole>(
    existing?.role ?? "Sales Manager"
  );
  const [moduleAccess, setModuleAccess] = React.useState<ModulePermission[]>(
    existing?.moduleAccess ?? ROLE_DEFAULT_MODULES["Sales Manager"]
  );

  const handleRoleChange = (nextRole: TeamRole) => {
    setRole(nextRole);
    if (!isEdit) {
      setModuleAccess(ROLE_DEFAULT_MODULES[nextRole]);
    }
  };

  const toggleModule = (mod: ModulePermission) => {
    setModuleAccess((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    if (!cleanName || !cleanEmail) return;

    if (isEdit && existing) {
      updateMutation.mutate(
        {
          memberId: existing.id,
          role,
          department: department.trim() || existing.department,
          moduleAccess,
        },
        { onSuccess: () => onClose() }
      );
    } else {
      inviteMutation.mutate(
        {
          name: cleanName,
          email: cleanEmail,
          department: department.trim() || "Revenue Operations",
          role,
          moduleAccess,
        },
        { onSuccess: () => onClose() }
      );
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {isEdit ? `Edit Access · ${existing?.name}` : "Invite Team Member"}
        </DialogTitle>
        <DialogDescription>
          {isEdit
            ? "Adjust RBAC role assignment and module-level workspace access."
            : "Send a workspace invitation with pre-configured RBAC permissions."}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Full Name
            </label>
            <Input
              required
              disabled={isEdit || isPending}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Rivera"
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Work Email
            </label>
            <Input
              required
              disabled={isEdit || isPending}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex.rivera@kestrelcrm.io"
              className="h-9 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              RBAC Role
            </label>
            <select
              value={role}
              disabled={isPending}
              onChange={(e) => handleRoleChange(e.target.value as TeamRole)}
              aria-label="Member RBAC role"
              className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
            >
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Department
            </label>
            <Input
              value={department}
              disabled={isPending}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Enterprise Sales"
              className="h-9 text-xs"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-foreground">
            Module Access Permissions
          </label>
          <div className="grid grid-cols-2 gap-2">
            {ALL_MODULES.map((mod) => {
              const checked = moduleAccess.includes(mod);
              return (
                <button
                  key={mod}
                  type="button"
                  disabled={isPending}
                  onClick={() => toggleModule(mod)}
                  className={`flex items-center justify-between rounded-md border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer disabled:opacity-60 ${
                    checked
                      ? "border-primary/40 bg-primary/10 text-primary dark:text-[#E5B8C4]"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>{mod}</span>
                  {checked && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={isPending}>
            <UserPlus className="h-3.5 w-3.5" />
            <span>
              {isPending
                ? isEdit
                  ? "Saving..."
                  : "Sending..."
                : isEdit
                ? "Save Changes"
                : "Send Invitation"}
            </span>
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

const MATRIX_ROWS: {
  capability: string;
  roles: Record<TeamRole, boolean>;
}[] = [
  {
    capability: "Manage Billing, Plans & API Keys",
    roles: {
      "Super Admin": true,
      "Team Admin": true,
      "Sales Manager": false,
      "AI Engineer": false,
      "Support Agent": false,
    },
  },
  {
    capability: "Invite & Revoke Workspace Members",
    roles: {
      "Super Admin": true,
      "Team Admin": true,
      "Sales Manager": false,
      "AI Engineer": false,
      "Support Agent": false,
    },
  },
  {
    capability: "Edit Contacts, Deals & Pipeline",
    roles: {
      "Super Admin": true,
      "Team Admin": true,
      "Sales Manager": true,
      "AI Engineer": false,
      "Support Agent": true,
    },
  },
  {
    capability: "Index Knowledge Base & Tune Persona",
    roles: {
      "Super Admin": true,
      "Team Admin": true,
      "Sales Manager": false,
      "AI Engineer": true,
      "Support Agent": true,
    },
  },
  {
    capability: "Modify n8n Workflows & Slack Routing",
    roles: {
      "Super Admin": true,
      "Team Admin": false,
      "Sales Manager": false,
      "AI Engineer": true,
      "Support Agent": false,
    },
  },
  {
    capability: "Take Over Escalated Inbox Threads",
    roles: {
      "Super Admin": true,
      "Team Admin": true,
      "Sales Manager": true,
      "AI Engineer": true,
      "Support Agent": true,
    },
  },
];

export function RolePermissionsMatrixModal() {
  const open = useUiStore((s) => s.roleMatrixModalOpen);
  const setOpen = useUiStore((s) => s.setRoleMatrixModalOpen);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
            <span>Role Permissions Matrix</span>
          </DialogTitle>
          <DialogDescription>
            Standard RBAC policy enforced across CRM, AI Knowledge, Automation,
            and Admin routes.
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left">
                <th className="px-3 py-2.5 font-semibold text-foreground">
                  Capability
                </th>
                {ALL_ROLES.map((r) => (
                  <th
                    key={r}
                    className="px-3 py-2.5 text-center font-semibold text-foreground whitespace-nowrap"
                  >
                    {r}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MATRIX_ROWS.map((row) => (
                <tr
                  key={row.capability}
                  className="border-b border-border last:border-b-0"
                >
                  <td className="px-3 py-2.5 font-medium text-foreground">
                    {row.capability}
                  </td>
                  {ALL_ROLES.map((r) => (
                    <td key={r} className="px-3 py-2.5 text-center">
                      {row.roles[r] ? (
                        <Check className="mx-auto h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <X className="mx-auto h-3.5 w-3.5 text-muted-foreground/50" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setOpen(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
