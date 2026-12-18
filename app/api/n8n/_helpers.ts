import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { isUuid } from "@/lib/crm/mappers";
import type { Database, WorkspaceMemberRole } from "@/types/database";

export type WorkspaceAccessResult =
  | {
      ok: true;
      isDemoMode: boolean;
      workspaceId: string;
      userId: string | null;
      role: WorkspaceMemberRole;
      supabase: SupabaseClient<Database> | null;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function requireWorkspaceAccess(
  workspaceId: string,
  allowedRoles?: WorkspaceMemberRole[]
): Promise<WorkspaceAccessResult> {
  if (!isSupabaseConfigured()) {
    return {
      ok: true,
      isDemoMode: true,
      workspaceId,
      userId: null,
      role: "super_admin",
      supabase: null,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  if (!isUuid(workspaceId)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Invalid workspace_id UUID." },
        { status: 400 }
      ),
    };
  }

  const { data: member, error: memberError } = await supabase
    .from("workspace_members")
    .select("role, status")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (memberError || !member) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Access denied for this workspace." },
        { status: 403 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(member.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error:
            "Your workspace role does not have permission for this n8n operation.",
        },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    isDemoMode: false,
    workspaceId,
    userId: user.id,
    role: member.role,
    supabase,
  };
}
