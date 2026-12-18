"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { sendWorkspaceInviteEmail } from "@/lib/email/resend";
import {
  apiKeyScopeToDb,
  isUuid,
  llmProviderToDb,
  planTierFromLabel,
  teamRoleToDb,
} from "@/lib/crm/mappers";
import type {
  ModulePermission,
  TeamMember,
  TeamRole,
  WorkspaceApiKey,
  WorkspaceSettings,
} from "@/types/crm";

export interface ActionResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

async function requireAdminContext(workspaceId: string) {
  if (!isSupabaseConfigured()) {
    return { demoMode: true as const, userId: "demo-user", supabase: null };
  }
  if (!isUuid(workspaceId)) {
    throw new Error("Invalid workspace identifier.");
  }
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Authentication required. Please sign in again.");
  }

  const { data: membership, error: memberErr } = await supabase
    .from("workspace_members")
    .select("id, role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (memberErr || !membership) {
    throw new Error("You are not an active member of this workspace.");
  }

  if (membership.role !== "super_admin" && membership.role !== "team_admin") {
    throw new Error(
      "Admin permissions (Super Admin or Team Admin) are required for this action."
    );
  }

  return { demoMode: false as const, userId: user.id, supabase };
}

function encryptSecretValue(raw: string): { ciphertext: string; last4: string } {
  const secretSource =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "kestrel-workspace-fallback-key";
  const key = crypto.createHash("sha256").update(secretSource).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(raw, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: `v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`,
    last4: raw.slice(-4),
  };
}

const createApiKeySchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().trim().min(2).max(80),
  scope: z.enum(["Read / Write", "Read Only", "Webhook Ingestion"]),
});

export async function createWorkspaceApiKeyAction(
  input: z.input<typeof createApiKeySchema>
): Promise<ActionResponse<WorkspaceApiKey>> {
  try {
    const parsed = createApiKeySchema.parse(input);
    const ctx = await requireAdminContext(parsed.workspaceId);

    const randomHex = crypto.randomBytes(16).toString("hex");
    const prefixBase =
      parsed.scope === "Webhook Ingestion"
        ? "ksl_hook"
        : parsed.scope === "Read Only"
        ? "ksl_ro"
        : "ksl_live";
    const keyPrefix = `${prefixBase}_${randomHex.slice(0, 6)}`;
    const rawToken = `${keyPrefix}${randomHex.slice(6)}`;
    const keyHash = crypto.createHash("sha256").update(rawToken).digest("hex");

    if (ctx.demoMode || !ctx.supabase) {
      return {
        ok: true,
        data: {
          id: `key-${Date.now()}`,
          name: parsed.name,
          prefix: keyPrefix,
          maskedKey: `${keyPrefix}••••••••••••••••`,
          fullKeyMock: rawToken,
          scope: parsed.scope,
          createdAt: new Date().toISOString().slice(0, 10),
          lastUsedAt: "Just generated",
        },
      };
    }

    const { data, error } = await ctx.supabase
      .from("workspace_api_keys")
      .insert({
        workspace_id: parsed.workspaceId,
        created_by: ctx.userId,
        name: parsed.name,
        key_prefix: keyPrefix,
        key_hash: keyHash,
        scope: apiKeyScopeToDb(parsed.scope),
      })
      .select("id, created_at")
      .single();

    if (error) return { ok: false, error: error.message };

    revalidatePath("/admin/settings");
    return {
      ok: true,
      data: {
        id: data.id,
        name: parsed.name,
        prefix: keyPrefix,
        maskedKey: `${keyPrefix}••••••••••••••••`,
        fullKeyMock: rawToken,
        scope: parsed.scope,
        createdAt: data.created_at.slice(0, 10),
        lastUsedAt: "Just generated",
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to create API key.",
    };
  }
}

export async function revokeWorkspaceApiKeyAction(
  workspaceId: string,
  keyId: string
): Promise<ActionResponse> {
  try {
    const ctx = await requireAdminContext(workspaceId);
    if (ctx.demoMode || !ctx.supabase || !isUuid(keyId)) {
      return { ok: true };
    }

    const { error } = await ctx.supabase
      .from("workspace_api_keys")
      .update({ revoked_at: new Date().toISOString() })
      .eq("workspace_id", workspaceId)
      .eq("id", keyId);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/admin/settings");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to revoke API key.",
    };
  }
}

const saveSettingsSchema = z.object({
  workspaceId: z.string().min(1),
  workspaceName: z.string().trim().min(2).max(100),
  industryVertical: z.string().trim().min(2).max(100),
  timezone: z.string().trim().min(2),
  aiDefaultTone: z.enum([
    "Consultative & Executive",
    "Direct & Technical",
    "Warm & Conversational",
  ]),
  themePreference: z.enum(["light", "dark", "system"]),
  autoSyncDailyViaN8n: z.boolean(),
  piiRedactionEnabled: z.boolean(),
  autoCrmSyncEnabled: z.boolean(),
  require2faForAdmins: z.boolean(),
  sessionTimeoutMinutes: z.number().int().min(5).max(1440),
  llmProvider: z.enum(["OpenAI", "Anthropic", "Google Gemini"]),
  defaultModel: z.string().trim().min(2),
  byokOpenAiKey: z.string().optional(),
  byokAnthropicKey: z.string().optional(),
  n8nBaseUrl: z.string().trim().optional(),
  n8nIngestionWebhookUrl: z.string().trim().optional(),
  n8nChatWebhookUrl: z.string().trim().optional(),
  n8nResyncWebhookUrl: z.string().trim().optional(),
});

export async function saveWorkspaceSettingsAction(
  input: z.input<typeof saveSettingsSchema>
): Promise<ActionResponse<Partial<WorkspaceSettings>>> {
  try {
    const parsed = saveSettingsSchema.parse(input);
    const ctx = await requireAdminContext(parsed.workspaceId);

    if (ctx.demoMode || !ctx.supabase) {
      return { ok: true };
    }

    const { error: wsErr } = await ctx.supabase
      .from("workspaces")
      .update({
        name: parsed.workspaceName,
        industry: parsed.industryVertical,
        timezone: parsed.timezone,
        default_tone: parsed.aiDefaultTone,
        theme_preference: parsed.themePreference,
        auto_sync_urls_daily: parsed.autoSyncDailyViaN8n,
        pii_redaction_enabled: parsed.piiRedactionEnabled,
        auto_crm_sync_enabled: parsed.autoCrmSyncEnabled,
        require_2fa: parsed.require2faForAdmins,
        session_timeout_minutes: parsed.sessionTimeoutMinutes,
      })
      .eq("id", parsed.workspaceId);

    if (wsErr) return { ok: false, error: wsErr.message };

    const secretPatch: Record<string, unknown> = {
      workspace_id: parsed.workspaceId,
      llm_provider: llmProviderToDb(parsed.llmProvider),
      default_model: parsed.defaultModel,
      n8n_base_url: parsed.n8nBaseUrl || null,
      n8n_ingestion_webhook_url: parsed.n8nIngestionWebhookUrl || null,
      n8n_chat_webhook_url: parsed.n8nChatWebhookUrl || null,
      n8n_resync_webhook_url: parsed.n8nResyncWebhookUrl || null,
      updated_by: ctx.userId,
    };

    if (
      parsed.byokOpenAiKey &&
      parsed.byokOpenAiKey.trim().length > 8 &&
      !parsed.byokOpenAiKey.includes("••••")
    ) {
      const enc = encryptSecretValue(parsed.byokOpenAiKey.trim());
      secretPatch.byok_openai_key_ciphertext = enc.ciphertext;
      secretPatch.byok_openai_key_last4 = enc.last4;
    }

    if (
      parsed.byokAnthropicKey &&
      parsed.byokAnthropicKey.trim().length > 8 &&
      !parsed.byokAnthropicKey.includes("••••")
    ) {
      const enc = encryptSecretValue(parsed.byokAnthropicKey.trim());
      secretPatch.byok_anthropic_key_ciphertext = enc.ciphertext;
      secretPatch.byok_anthropic_key_last4 = enc.last4;
    }

    const { error: secErr } = await ctx.supabase
      .from("workspace_secrets")
      .upsert(secretPatch as never, { onConflict: "workspace_id" });

    if (secErr) return { ok: false, error: secErr.message };

    revalidatePath("/admin/settings");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to save settings.",
    };
  }
}

const inviteMemberSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  department: z.string().trim().min(2).max(60),
  role: z.enum([
    "Super Admin",
    "Team Admin",
    "Sales Manager",
    "AI Engineer",
    "Support Agent",
  ]),
  moduleAccess: z.array(
    z.enum([
      "CRM",
      "Knowledge Base",
      "Slack",
      "n8n Workflows",
      "Analytics",
      "Admin & Billing",
    ])
  ),
});

export async function inviteWorkspaceMemberAction(
  input: z.input<typeof inviteMemberSchema>
): Promise<ActionResponse<TeamMember>> {
  try {
    const parsed = inviteMemberSchema.parse(input);
    const ctx = await requireAdminContext(parsed.workspaceId);

    const initials = parsed.name
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    if (ctx.demoMode || !ctx.supabase) {
      return {
        ok: true,
        data: {
          id: `tm-${Date.now()}`,
          name: parsed.name,
          initials: initials || "TM",
          email: parsed.email.toLowerCase(),
          role: parsed.role,
          department: parsed.department,
          activeThreads: 0,
          status: "Pending",
          lastActive: "Invite sent",
          moduleAccess: parsed.moduleAccess as ModulePermission[],
        },
      };
    }

    const { data, error } = await ctx.supabase
      .from("workspace_members")
      .insert({
        workspace_id: parsed.workspaceId,
        full_name: parsed.name,
        email: parsed.email.toLowerCase(),
        department: parsed.department,
        role: teamRoleToDb(parsed.role),
        status: "pending",
        module_access: parsed.moduleAccess,
      })
      .select("id")
      .single();

    if (error) return { ok: false, error: error.message };

    const { data: wsInfo } = await ctx.supabase
      .from("workspaces")
      .select("name")
      .eq("id", parsed.workspaceId)
      .maybeSingle();

    await sendWorkspaceInviteEmail({
      toEmail: parsed.email.toLowerCase(),
      inviteeName: parsed.name,
      workspaceName: wsInfo?.name ?? "Kestrel CRM Workspace",
      roleLabel: parsed.role,
    });

    revalidatePath("/admin/team");
    return {
      ok: true,
      data: {
        id: data.id,
        name: parsed.name,
        initials: initials || "TM",
        email: parsed.email.toLowerCase(),
        role: parsed.role,
        department: parsed.department,
        activeThreads: 0,
        status: "Pending",
        lastActive: "Invite sent",
        moduleAccess: parsed.moduleAccess as ModulePermission[],
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to invite member.",
    };
  }
}

export async function updateWorkspaceMemberAction(input: {
  workspaceId: string;
  memberId: string;
  role: TeamRole;
  department: string;
  moduleAccess: ModulePermission[];
}): Promise<ActionResponse> {
  try {
    const ctx = await requireAdminContext(input.workspaceId);
    if (ctx.demoMode || !ctx.supabase || !isUuid(input.memberId)) {
      return { ok: true };
    }

    const { error } = await ctx.supabase
      .from("workspace_members")
      .update({
        role: teamRoleToDb(input.role),
        department: input.department,
        module_access: input.moduleAccess,
      })
      .eq("workspace_id", input.workspaceId)
      .eq("id", input.memberId);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/admin/team");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update member.",
    };
  }
}

export async function removeWorkspaceMemberAction(
  workspaceId: string,
  memberId: string
): Promise<ActionResponse> {
  try {
    const ctx = await requireAdminContext(workspaceId);
    if (ctx.demoMode || !ctx.supabase || !isUuid(memberId)) {
      return { ok: true };
    }

    const { error } = await ctx.supabase
      .from("workspace_members")
      .delete()
      .eq("workspace_id", workspaceId)
      .eq("id", memberId);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/admin/team");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to remove member.",
    };
  }
}

export async function updateBillingPlanAction(input: {
  workspaceId: string;
  planName: string;
  billingCycle: "Monthly" | "Annual";
  monthlyPriceUsd: number;
  aiQueriesLimit: number;
  knowledgeChunksLimit: number;
  slackSeatsLimit: number;
  n8nExecutionsLimit: number;
  seatsLimit: number;
}): Promise<ActionResponse> {
  try {
    const ctx = await requireAdminContext(input.workspaceId);
    if (ctx.demoMode || !ctx.supabase) {
      return { ok: true };
    }

    const { error } = await ctx.supabase
      .from("billing_subscriptions")
      .update({
        plan_tier: planTierFromLabel(input.planName),
        billing_cycle: input.billingCycle === "Annual" ? "annual" : "monthly",
        monthly_price_usd: input.monthlyPriceUsd,
        ai_queries_limit: input.aiQueriesLimit,
        vector_chunks_limit: input.knowledgeChunksLimit,
        slack_seats_limit: input.slackSeatsLimit,
        n8n_executions_limit: input.n8nExecutionsLimit,
        team_seats_limit: input.seatsLimit,
      })
      .eq("workspace_id", input.workspaceId);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/admin/billing");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Failed to update billing plan.",
    };
  }
}

export async function updateBillingPaymentAction(input: {
  workspaceId: string;
  cardBrand: string;
  cardLast4: string;
  cardExpiry: string;
  billingEmail: string;
}): Promise<ActionResponse> {
  try {
    const ctx = await requireAdminContext(input.workspaceId);
    if (ctx.demoMode || !ctx.supabase) {
      return { ok: true };
    }

    const cleanLast4 = input.cardLast4.replace(/\D/g, "").slice(-4).padStart(4, "4");
    const { error } = await ctx.supabase
      .from("billing_subscriptions")
      .update({
        card_brand: input.cardBrand,
        card_last4: cleanLast4,
        card_expiry: input.cardExpiry,
        billing_email: input.billingEmail,
      })
      .eq("workspace_id", input.workspaceId);

    if (error) return { ok: false, error: error.message };
    revalidatePath("/admin/billing");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to update payment method.",
    };
  }
}
