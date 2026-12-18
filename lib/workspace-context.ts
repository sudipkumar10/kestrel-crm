import { cookies } from "next/headers";
import { WORKSPACES } from "@/data/mock-data";
import { createClient } from "@/lib/supabase/server";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  BillingPlanTier,
  WorkspaceMemberRole,
} from "@/types/database";

export const WORKSPACE_COOKIE_NAME = "kestrel_active_workspace_id";

export interface WorkspaceMembershipSummary {
  membershipId: string;
  workspaceId: string;
  name: string;
  slug: string;
  industry: string;
  region: string;
  planLabel: string;
  role: WorkspaceMemberRole;
  moduleAccess: string[];
}

export interface WorkspaceUserSummary {
  id: string;
  email: string;
  fullName: string;
  initials: string;
  avatarUrl: string | null;
}

export interface WorkspaceContextData {
  isDemoMode: boolean;
  isAuthenticated: boolean;
  user: WorkspaceUserSummary | null;
  memberships: WorkspaceMembershipSummary[];
  activeWorkspace: WorkspaceMembershipSummary | null;
  activeRole: WorkspaceMemberRole | null;
  moduleAccess: string[];
}

const DEMO_MODULES = [
  "CRM",
  "Knowledge Base",
  "Slack",
  "n8n Workflows",
  "Analytics",
  "Admin & Billing",
];

export function computeInitials(name: string, email?: string | null): string {
  const cleaned = name.trim();
  if (cleaned) {
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return cleaned.slice(0, 2).toUpperCase();
  }
  if (email) {
    return email.slice(0, 2).toUpperCase();
  }
  return "KC";
}

export function formatRoleLabel(role: WorkspaceMemberRole | null): string {
  switch (role) {
    case "super_admin":
      return "Super Admin";
    case "team_admin":
      return "Team Admin";
    case "sales_manager":
      return "Sales Manager";
    case "ai_engineer":
      return "AI Engineer";
    case "support_agent":
      return "Support Agent";
    default:
      return "Workspace Member";
  }
}

function formatPlanTier(tier: BillingPlanTier | undefined): string {
  switch (tier) {
    case "enterprise_pro":
      return "Enterprise Pro";
    case "growth":
      return "Growth";
    case "starter":
      return "Starter";
    default:
      return "Starter";
  }
}

function extractRegionFromTimezone(timezone: string): string {
  if (timezone.includes("Europe/")) return "EU-Central";
  if (timezone.includes("Asia/")) return "APAC";
  if (timezone.includes("America/New_York")) return "US-East";
  if (timezone.includes("America/Los_Angeles")) return "US-West";
  return "Global";
}

interface JoinedWorkspaceMemberRow {
  id: string;
  workspace_id: string;
  full_name: string;
  role: WorkspaceMemberRole;
  status: string;
  module_access: string[];
  workspaces: {
    id: string;
    name: string;
    slug: string;
    industry: string;
    timezone: string;
  } | null;
}

export async function getCurrentWorkspaceContext(): Promise<WorkspaceContextData> {
  const cookieStore = await cookies();
  const preferredWorkspaceId =
    cookieStore.get(WORKSPACE_COOKIE_NAME)?.value ?? null;

  if (!isSupabaseConfigured()) {
    const demoMemberships: WorkspaceMembershipSummary[] = WORKSPACES.map(
      (ws) => ({
        membershipId: `demo-${ws.id}`,
        workspaceId: ws.id,
        name: ws.name,
        slug: ws.id,
        industry: "B2B SaaS & Enterprise Cloud",
        region: ws.region,
        planLabel: ws.plan,
        role: "super_admin",
        moduleAccess: DEMO_MODULES,
      })
    );

    const activeWorkspace =
      demoMemberships.find((m) => m.workspaceId === preferredWorkspaceId) ??
      demoMemberships[0] ??
      null;

    return {
      isDemoMode: true,
      isAuthenticated: true,
      user: {
        id: "demo-user-mv",
        email: "marcus.vance@kestrelcrm.io",
        fullName: "Marcus Vance",
        initials: "MV",
        avatarUrl: null,
      },
      memberships: demoMemberships,
      activeWorkspace,
      activeRole: "super_admin",
      moduleAccess: DEMO_MODULES,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      isDemoMode: false,
      isAuthenticated: false,
      user: null,
      memberships: [],
      activeWorkspace: null,
      activeRole: null,
      moduleAccess: [],
    };
  }

  // Link any pending/invited workspace_members rows matching the user's verified email
  if (user.email && isSupabaseAdminConfigured()) {
    try {
      const admin = createAdminClient();
      await admin
        .from("workspace_members")
        .update({
          user_id: user.id,
          status: "active",
          last_active_at: new Date().toISOString(),
        })
        .eq("email", user.email.toLowerCase())
        .is("user_id", null);
    } catch {
      // Non-fatal if admin claim cannot run
    }
  }

  const { data: memberRows } = await supabase
    .from("workspace_members")
    .select(
      "id, workspace_id, full_name, role, status, module_access, workspaces(id, name, slug, industry, timezone)"
    )
    .eq("user_id", user.id)
    .eq("status", "active");

  const typedRows = (memberRows ?? []) as unknown as JoinedWorkspaceMemberRow[];
  const workspaceIds = typedRows.map((r) => r.workspace_id);

  const planByWorkspace = new Map<string, string>();
  if (workspaceIds.length > 0) {
    const { data: subRows } = await supabase
      .from("billing_subscriptions")
      .select("workspace_id, plan_tier")
      .in("workspace_id", workspaceIds);

    (subRows ?? []).forEach((sub) => {
      planByWorkspace.set(
        sub.workspace_id,
        formatPlanTier(sub.plan_tier as BillingPlanTier)
      );
    });
  }

  const memberships: WorkspaceMembershipSummary[] = typedRows
    .filter((row) => row.workspaces !== null)
    .map((row) => {
      const ws = row.workspaces!;
      return {
        membershipId: row.id,
        workspaceId: ws.id,
        name: ws.name,
        slug: ws.slug,
        industry: ws.industry,
        region: extractRegionFromTimezone(ws.timezone),
        planLabel: planByWorkspace.get(ws.id) ?? "Starter",
        role: row.role,
        moduleAccess: row.module_access ?? [],
      };
    });

  const activeWorkspace =
    memberships.find((m) => m.workspaceId === preferredWorkspaceId) ??
    memberships[0] ??
    null;

  const metadataName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : typeof user.user_metadata?.name === "string"
      ? user.user_metadata.name
      : "";
  const resolvedName =
    metadataName ||
    typedRows[0]?.full_name ||
    user.email?.split("@")[0] ||
    "Workspace User";

  return {
    isDemoMode: false,
    isAuthenticated: true,
    user: {
      id: user.id,
      email: user.email ?? "",
      fullName: resolvedName,
      initials: computeInitials(resolvedName, user.email),
      avatarUrl:
        typeof user.user_metadata?.avatar_url === "string"
          ? user.user_metadata.avatar_url
          : null,
    },
    memberships,
    activeWorkspace,
    activeRole: activeWorkspace?.role ?? null,
    moduleAccess: activeWorkspace?.moduleAccess ?? [],
  };
}
