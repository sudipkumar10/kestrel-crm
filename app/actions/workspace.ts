"use server";

import crypto from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { WORKSPACE_COOKIE_NAME } from "@/lib/workspace-context";
import { sendWorkspaceWelcomeEmail } from "@/lib/email/resend";
import type { Database } from "@/types/database";

const ALL_MODULES = [
  "CRM",
  "Knowledge Base",
  "Slack",
  "n8n Workflows",
  "Analytics",
  "Admin & Billing",
];

const createWorkspaceSchema = z.object({
  workspaceName: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters.")
    .max(80, "Workspace name must be under 80 characters."),
  industry: z
    .string()
    .trim()
    .min(2, "Industry or vertical is required.")
    .max(80),
  aiTone: z.enum([
    "Consultative & Executive",
    "Direct & Technical",
    "Warm & Conversational",
  ]),
  slackChannel: z
    .string()
    .trim()
    .min(2, "Default Slack alert channel is required.")
    .max(60)
    .transform((val) => (val.startsWith("#") ? val : `#${val}`)),
});

export type CreateWorkspaceInput = z.input<typeof createWorkspaceSchema>;

export interface WorkspaceActionResult {
  ok: boolean;
  workspaceId?: string;
  alreadyProvisioned?: boolean;
  error?: string;
}

function slugifyName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = crypto.randomUUID().slice(0, 6);
  return `${base || "workspace"}-${suffix}`;
}

function formatOnboardingDbError(
  rawMessage: string,
  adminConfigured: boolean
): string {
  const lower = rawMessage.toLowerCase();
  if (
    !adminConfigured &&
    (lower.includes("permission denied") ||
      lower.includes("row-level security") ||
      lower.includes("rls") ||
      lower.includes("policy"))
  ) {
    return `${rawMessage}. SUPABASE_SERVICE_ROLE_KEY is missing from the server environment — add SUPABASE_SERVICE_ROLE_KEY in your environment secrets and restart the server so initial workspace provisioning can bypass RLS securely.`;
  }
  if (!adminConfigured) {
    return `${rawMessage} (SUPABASE_SERVICE_ROLE_KEY is not configured in the server environment.)`;
  }
  return rawMessage;
}

async function rollbackWorkspace(
  db: SupabaseClient<Database>,
  workspaceId: string
): Promise<void> {
  try {
    await db.from("workspaces").delete().eq("id", workspaceId);
  } catch {
    // Best-effort cleanup; foreign keys cascade child rows
  }
}

export async function createInitialWorkspaceAction(
  rawInput: CreateWorkspaceInput
): Promise<WorkspaceActionResult> {
  const parsed = createWorkspaceSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid onboarding input.",
    };
  }

  const cookieStore = await cookies();

  if (!isSupabaseConfigured()) {
    cookieStore.set(WORKSPACE_COOKIE_NAME, "ws-na-ent", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return { ok: true, workspaceId: "ws-na-ent" };
  }

  // 1. Always verify the authenticated user via the SSR server client first
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  // 2. Use the server-only service-role admin client for atomic provisioning;
  //    if SUPABASE_SERVICE_ROLE_KEY is missing, fall back to the user client with clear guidance.
  const adminConfigured = isSupabaseAdminConfigured();
  const db: SupabaseClient<Database> = adminConfigured
    ? createAdminClient()
    : supabase;

  // 3. Idempotency: reuse existing workspace_members row if already present
  const { data: existingMember, error: existingMemberError } = await db
    .from("workspace_members")
    .select("workspace_id, status")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (existingMemberError && !adminConfigured) {
    return {
      ok: false,
      error: formatOnboardingDbError(existingMemberError.message, false),
    };
  }

  if (existingMember?.workspace_id) {
    if (existingMember.status !== "active") {
      await db
        .from("workspace_members")
        .update({
          status: "active",
          last_active_at: new Date().toISOString(),
        })
        .eq("workspace_id", existingMember.workspace_id)
        .eq("user_id", user.id);
    }

    cookieStore.set(WORKSPACE_COOKIE_NAME, existingMember.workspace_id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    revalidatePath("/", "layout");
    return {
      ok: true,
      workspaceId: existingMember.workspace_id,
      alreadyProvisioned: true,
    };
  }

  const { workspaceName, industry, aiTone, slackChannel } = parsed.data;
  const slug = slugifyName(workspaceName);

  // 4. Atomic provisioning: workspaces -> workspace_members -> agent_configs -> billing_subscriptions
  const { data: createdWorkspace, error: wsError } = await db
    .from("workspaces")
    .insert({
      name: workspaceName,
      slug,
      industry,
      default_tone: aiTone,
      theme_preference: "light",
      auto_sync_urls_daily: true,
      require_2fa: true,
      session_timeout_minutes: 60,
    })
    .select("id")
    .single();

  if (wsError || !createdWorkspace) {
    return {
      ok: false,
      error: formatOnboardingDbError(
        wsError?.message ?? "Unable to create workspace tenant.",
        adminConfigured
      ),
    };
  }

  const workspaceId = createdWorkspace.id;
  const fullName =
    (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()) ||
    user.email?.split("@")[0] ||
    "Workspace Owner";

  const { error: memberError } = await db.from("workspace_members").insert({
    workspace_id: workspaceId,
    user_id: user.id,
    full_name: fullName,
    email: (user.email ?? `${user.id}@kestrelcrm.local`).toLowerCase(),
    role: "super_admin",
    status: "active",
    department: "Revenue Operations",
    module_access: ALL_MODULES,
    last_active_at: new Date().toISOString(),
  });

  if (memberError) {
    await rollbackWorkspace(db, workspaceId);
    return {
      ok: false,
      error: formatOnboardingDbError(memberError.message, adminConfigured),
    };
  }

  const defaultEscalationRules = [
    {
      id: "esc-1",
      name: "Custom Legal / MSA Redline",
      condition:
        "Intent matches contract redlines, custom DPA, or liability cap changes",
      targetChannel: slackChannel,
      enabled: true,
    },
    {
      id: "esc-2",
      name: "Low Retrieval Confidence (< 0.72)",
      condition:
        "Top-K semantic similarity score falls below 0.72 across 2 turns",
      targetChannel: slackChannel,
      enabled: true,
    },
  ];

  const { error: agentError } = await db.from("agent_configs").insert({
    workspace_id: workspaceId,
    agent_name: "Kestrel Concierge",
    role_title: "24/7 Revenue & Technical Support Specialist",
    tone: aiTone,
    llm_model: "gpt-4o-mini",
    system_prompt:
      "You are Kestrel Concierge, an enterprise sales and support assistant. Ground every technical, security, and pricing answer strictly in retrieved knowledge base chunks and cite sources clearly.",
    temperature: 0.2,
    top_k: 4,
    confidence_threshold: 0.72,
    require_citations: true,
    strict_fallback: true,
    escalate_on_trigger: true,
    slack_alert_channel: slackChannel,
    sync_qualified_leads: true,
    escalation_rules: defaultEscalationRules,
  });

  if (agentError) {
    await rollbackWorkspace(db, workspaceId);
    return {
      ok: false,
      error: formatOnboardingDbError(agentError.message, adminConfigured),
    };
  }

  const renewalDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const { error: billingError } = await db
    .from("billing_subscriptions")
    .insert({
      workspace_id: workspaceId,
      plan_tier: "starter",
      billing_cycle: "monthly",
      monthly_price_usd: 99,
      ai_queries_used: 0,
      ai_queries_limit: 10000,
      vector_chunks_used: 0,
      vector_chunks_limit: 25000,
      slack_seats_used: 1,
      slack_seats_limit: 5,
      n8n_executions_used: 0,
      n8n_executions_limit: 25000,
      team_seats_limit: 5,
      billing_email: user.email ?? null,
      renewal_date: renewalDate,
    });

  if (billingError) {
    await rollbackWorkspace(db, workspaceId);
    return {
      ok: false,
      error: formatOnboardingDbError(billingError.message, adminConfigured),
    };
  }

  if (user.email) {
    await sendWorkspaceWelcomeEmail({
      toEmail: user.email,
      ownerName: fullName,
      workspaceName,
    });
  }

  cookieStore.set(WORKSPACE_COOKIE_NAME, workspaceId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  revalidatePath("/", "layout");

  return { ok: true, workspaceId };
}

export async function switchActiveWorkspaceAction(
  workspaceId: string
): Promise<WorkspaceActionResult> {
  const cleanId = workspaceId.trim();
  if (!cleanId) {
    return { ok: false, error: "Workspace ID is required." };
  }

  const cookieStore = await cookies();

  if (!isSupabaseConfigured()) {
    cookieStore.set(WORKSPACE_COOKIE_NAME, cleanId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    revalidatePath("/", "layout");
    return { ok: true, workspaceId: cleanId };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Authentication required." };
  }

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("workspace_id", cleanId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!membership) {
    return { ok: false, error: "Access denied for the requested workspace." };
  }

  cookieStore.set(WORKSPACE_COOKIE_NAME, cleanId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  revalidatePath("/", "layout");
  return { ok: true, workspaceId: cleanId };
}

export async function clearActiveWorkspaceAction(): Promise<{ ok: boolean }> {
  const cookieStore = await cookies();
  cookieStore.delete(WORKSPACE_COOKIE_NAME);
  revalidatePath("/", "layout");
  return { ok: true };
}
