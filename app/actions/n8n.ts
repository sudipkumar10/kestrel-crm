"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { isUuid } from "@/lib/crm/mappers";
import { dispatchN8nWebhook, logN8nExecution } from "@/lib/n8n/client";
import type { AiPersonaConfig } from "@/types/crm";
import type { Json } from "@/types/database";

const deployPersonaSchema = z.object({
  workspaceId: z.string().trim().min(1),
  config: z.object({
    name: z.string().trim().min(1).max(120),
    roleTitle: z.string().trim().min(1).max(160),
    tone: z.enum([
      "Consultative & Executive",
      "Direct & Technical",
      "Warm & Conversational",
    ]),
    model: z.string().trim().min(1).max(120),
    greetingMessage: z.string().trim().max(2000),
    systemPrompt: z.string().trim().max(6000),
    temperature: z.number().min(0).max(2),
    topK: z.number().int().min(1).max(20),
    confidenceThreshold: z.number().min(0).max(1),
    sourceScopes: z.array(z.string()),
    requireCitation: z.boolean(),
    strictFallback: z.boolean(),
    escalateTrigger: z.string(),
    slackAlertChannel: z.string().trim().min(2).max(80),
    crmSyncEnabled: z.boolean(),
    escalationRules: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        condition: z.string(),
        targetChannel: z.string(),
        enabled: z.boolean(),
      })
    ),
  }),
});

export interface DeployPersonaResult {
  ok: boolean;
  mode: "live_n8n" | "simulation";
  channel: string;
  error?: string;
}

export async function deployPersonaToSlackAction(rawInput: {
  workspaceId: string;
  config: AiPersonaConfig;
}): Promise<DeployPersonaResult> {
  const parsed = deployPersonaSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      mode: "simulation",
      channel: rawInput.config.slackAlertChannel,
      error: parsed.error.issues[0]?.message ?? "Invalid persona config.",
    };
  }

  const { workspaceId, config } = parsed.data;
  const channel = config.slackAlertChannel.startsWith("#")
    ? config.slackAlertChannel
    : `#${config.slackAlertChannel}`;

  if (!isSupabaseConfigured()) {
    return { ok: true, mode: "simulation", channel };
  }

  if (!isUuid(workspaceId)) {
    return {
      ok: false,
      mode: "simulation",
      channel,
      error: "Invalid workspace UUID.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      mode: "simulation",
      channel,
      error: "Authentication required.",
    };
  }

  const { data: member } = await supabase
    .from("workspace_members")
    .select("role, status")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (
    !member ||
    !["super_admin", "team_admin", "ai_engineer"].includes(member.role)
  ) {
    return {
      ok: false,
      mode: "simulation",
      channel,
      error: "Only Super Admins, Team Admins, or AI Engineers can deploy to Slack.",
    };
  }

  const sourceUuids = config.sourceScopes.filter(isUuid);
  const { error: upsertErr } = await supabase.from("agent_configs").upsert(
    {
      workspace_id: workspaceId,
      agent_name: config.name,
      role_title: config.roleTitle,
      tone: config.tone,
      llm_model: config.model,
      greeting_message: config.greetingMessage,
      system_prompt: config.systemPrompt,
      temperature: config.temperature,
      top_k: config.topK,
      confidence_threshold: config.confidenceThreshold,
      selected_source_ids: sourceUuids,
      require_citations: config.requireCitation,
      strict_fallback: config.strictFallback,
      escalate_on_trigger: true,
      slack_alert_channel: channel,
      sync_qualified_leads: config.crmSyncEnabled,
      escalation_rules: config.escalationRules as unknown as Json,
    },
    { onConflict: "workspace_id" }
  );

  if (upsertErr) {
    return {
      ok: false,
      mode: "simulation",
      channel,
      error: upsertErr.message,
    };
  }

  const dispatch = await dispatchN8nWebhook({
    kind: "test",
    workspaceId,
    payload: {
      event: "kestrel.persona.deployed",
      agent_name: config.name,
      llm_model: config.model,
      slack_alert_channel: channel,
      top_k: config.topK,
      confidence_threshold: config.confidenceThreshold,
    },
  });

  await logN8nExecution({
    workspaceId,
    triggerTypeHint: "slack_event",
    nameHint: "escalate",
    status: dispatch.errorMessage ? "warning" : "success",
    triggerSource: `Deploy Persona to Slack · ${channel}`,
    durationMs: dispatch.durationMs,
    requestPayload: {
      agent_name: config.name,
      model: config.model,
      slack_channel: channel,
    },
    responsePayload: dispatch.responseBody ?? {
      deployed: true,
      mode: dispatch.mode,
      channel,
    },
    errorMessage: dispatch.errorMessage,
  });

  return {
    ok: true,
    mode: dispatch.mode,
    channel,
  };
}
