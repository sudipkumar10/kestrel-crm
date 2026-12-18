"use client";

import {
  AI_PERSONA_CONFIG,
  BILLING_SUMMARY,
  CONTACTS_LEADS,
  CONVERSATION_THREADS,
  DEALS_PIPELINE,
  KNOWLEDGE_CHUNKS_BY_SOURCE,
  KNOWLEDGE_SOURCES,
  N8N_WORKFLOWS,
  PLAYGROUND_PRESETS,
  SLACK_MAPPINGS,
  TASKS_LIST,
  TEAM_MEMBERS,
  WORKFLOW_EXECUTIONS,
  WORKSPACE_API_KEYS,
  WORKSPACE_SETTINGS,
  WORKSPACES,
} from "@/data/mock-data";
import { createClient } from "@/lib/supabase/client";
import {
  buildActivityTimelineFromLiveTables,
  buildDashboardAnalyticsFromLiveTables,
  buildIntegrationsFromWorkspace,
  buildNotificationsFromLiveTables,
  buildWebhookEndpointsFromWorkflows,
  isLiveSupabaseWorkspace,
  mapAgentConfigRowToUi,
  mapApiKeyRowToUi,
  mapBillingToUi,
  mapContactRowToUi,
  mapConversationWithMessagesToUi,
  mapDealRowToUi,
  mapDocumentChunksToUi,
  mapExecutionLogRowToUi,
  mapKnowledgeSourceRowToUi,
  mapSlackRoutingRowToUi,
  mapTaskRowToUi,
  mapTeamMemberRowToUi,
  mapWorkflowRowToUi,
  mapWorkspaceAndSecretsToSettings,
} from "@/lib/crm/mappers";
import type {
  ActivityFeedItem,
  AiPersonaConfig,
  BillingSummary,
  ChannelMetric,
  ChannelType,
  ContactLead,
  ConversationThread,
  DailyMetricPoint,
  DealItem,
  FunnelStageMetric,
  IntegrationItem,
  KnowledgeChunkPreview,
  KnowledgeSource,
  KpiSummary,
  PlaygroundPreset,
  SlackChannelMapping,
  TaskItem,
  TeamMember,
  WebhookEndpoint,
  WorkflowExecutionLog,
  WorkflowItem,
  WorkspaceApiKey,
  WorkspaceNotification,
  WorkspaceOption,
  WorkspaceSettings,
} from "@/types/crm";
import type {
  AgentConfigRow,
  BillingInvoiceRow,
  BillingSubscriptionRow,
  ContactLeadRow,
  ConversationRow,
  DealRow,
  DocumentChunkRow,
  KnowledgeSourceRow,
  MessageRow,
  N8nExecutionLogRow,
  N8nWorkflowRow,
  SlackRoutingRow,
  TaskRow,
  WorkspaceApiKeyRow,
  WorkspaceMemberRow,
  WorkspaceRow,
  WorkspaceSecretRow,
} from "@/types/database";

async function fetchMembersMap(
  workspaceId: string
): Promise<{
  rows: WorkspaceMemberRow[];
  byId: Map<string, WorkspaceMemberRow>;
}> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("workspace_members")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  const rows = (data ?? []) as WorkspaceMemberRow[];
  return {
    rows,
    byId: new Map(rows.map((m) => [m.id, m])),
  };
}

export async function fetchWorkspacesQuery(
  isDemoMode: boolean
): Promise<WorkspaceOption[]> {
  if (!isDemoMode) {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("workspaces")
        .select("id, name, timezone")
        .order("created_at", { ascending: true });
      if (!error && data && data.length > 0) {
        return data.map((ws) => ({
          id: ws.id,
          name: ws.name,
          region: ws.timezone.includes("Europe")
            ? "EU-Central"
            : ws.timezone.includes("Asia")
            ? "APAC"
            : "US-West",
          plan: "Enterprise Pro",
        }));
      }
    } catch {
      // Fallback below
    }
  }
  return WORKSPACES;
}

export async function fetchContactsQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<ContactLead[]> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return CONTACTS_LEADS;
  }

  const supabase = createClient();
  const [{ byId: memberById }, contactsRes] = await Promise.all([
    fetchMembersMap(workspaceId),
    supabase
      .from("contacts_leads")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("last_activity_at", { ascending: false }),
  ]);

  if (contactsRes.error) throw new Error(contactsRes.error.message);
  const rows = (contactsRes.data ?? []) as ContactLeadRow[];
  if (rows.length === 0) return CONTACTS_LEADS;

  return rows.map((row) => mapContactRowToUi(row, memberById));
}

export async function fetchDealsQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<DealItem[]> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return DEALS_PIPELINE;
  }

  const supabase = createClient();
  const [{ byId: memberById }, contactsRes, dealsRes] = await Promise.all([
    fetchMembersMap(workspaceId),
    supabase
      .from("contacts_leads")
      .select("*")
      .eq("workspace_id", workspaceId),
    supabase
      .from("deals")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("position", { ascending: true })
      .order("updated_at", { ascending: false }),
  ]);

  if (dealsRes.error) throw new Error(dealsRes.error.message);
  if (contactsRes.error) throw new Error(contactsRes.error.message);

  const dealRows = (dealsRes.data ?? []) as DealRow[];
  if (dealRows.length === 0) return DEALS_PIPELINE;

  const contactById = new Map(
    ((contactsRes.data ?? []) as ContactLeadRow[]).map((c) => [c.id, c])
  );

  return dealRows.map((row) => mapDealRowToUi(row, memberById, contactById));
}

export async function fetchConversationsQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<ConversationThread[]> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return CONVERSATION_THREADS;
  }

  const supabase = createClient();
  const [{ byId: memberById }, contactsRes, convsRes, msgsRes] =
    await Promise.all([
      fetchMembersMap(workspaceId),
      supabase
        .from("contacts_leads")
        .select("*")
        .eq("workspace_id", workspaceId),
      supabase
        .from("conversations")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("last_message_at", { ascending: false }),
      supabase
        .from("messages")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: true }),
    ]);

  if (convsRes.error) throw new Error(convsRes.error.message);
  if (msgsRes.error) throw new Error(msgsRes.error.message);
  if (contactsRes.error) throw new Error(contactsRes.error.message);

  const convRows = (convsRes.data ?? []) as ConversationRow[];
  if (convRows.length === 0) return CONVERSATION_THREADS;

  const contactById = new Map(
    ((contactsRes.data ?? []) as ContactLeadRow[]).map((c) => [c.id, c])
  );
  const messagesByConv = new Map<string, MessageRow[]>();
  for (const m of (msgsRes.data ?? []) as MessageRow[]) {
    const arr = messagesByConv.get(m.conversation_id) ?? [];
    arr.push(m);
    messagesByConv.set(m.conversation_id, arr);
  }

  return convRows.map((conv) =>
    mapConversationWithMessagesToUi(
      conv,
      messagesByConv.get(conv.id) ?? [],
      contactById,
      memberById
    )
  );
}

export async function fetchTasksQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<TaskItem[]> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return TASKS_LIST;
  }

  const supabase = createClient();
  const [{ byId: memberById }, contactsRes, dealsRes, tasksRes] =
    await Promise.all([
      fetchMembersMap(workspaceId),
      supabase
        .from("contacts_leads")
        .select("*")
        .eq("workspace_id", workspaceId),
      supabase.from("deals").select("*").eq("workspace_id", workspaceId),
      supabase
        .from("tasks")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false }),
    ]);

  if (tasksRes.error) throw new Error(tasksRes.error.message);
  const taskRows = (tasksRes.data ?? []) as TaskRow[];
  if (taskRows.length === 0) return TASKS_LIST;

  const contactById = new Map(
    ((contactsRes.data ?? []) as ContactLeadRow[]).map((c) => [c.id, c])
  );
  const dealById = new Map(
    ((dealsRes.data ?? []) as DealRow[]).map((d) => [d.id, d])
  );

  return taskRows.map((row) =>
    mapTaskRowToUi(row, memberById, contactById, dealById)
  );
}

export async function fetchKnowledgeSourcesQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<KnowledgeSource[]> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return KNOWLEDGE_SOURCES;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("knowledge_sources")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  const rows = (data ?? []) as KnowledgeSourceRow[];
  if (rows.length === 0) return KNOWLEDGE_SOURCES;

  return rows.map(mapKnowledgeSourceRowToUi);
}

export async function fetchKnowledgeChunksQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<Record<string, KnowledgeChunkPreview[]>> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return KNOWLEDGE_CHUNKS_BY_SOURCE;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("document_chunks")
    .select(
      "id, workspace_id, source_id, chunk_index, content, metadata, created_at"
    )
    .eq("workspace_id", workspaceId)
    .order("chunk_index", { ascending: true })
    .limit(200);

  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as DocumentChunkRow[];
  if (rows.length === 0) return KNOWLEDGE_CHUNKS_BY_SOURCE;

  return mapDocumentChunksToUi(rows);
}

export async function fetchAiPersonaQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<AiPersonaConfig> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return AI_PERSONA_CONFIG;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("agent_configs")
    .select("*")
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return mapAgentConfigRowToUi((data as AgentConfigRow | null) ?? null);
}

export async function fetchPlaygroundPresetsQuery(): Promise<PlaygroundPreset[]> {
  return PLAYGROUND_PRESETS;
}

export async function fetchWorkflowsQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<WorkflowItem[]> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return N8N_WORKFLOWS;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("n8n_workflows")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  const rows = (data ?? []) as N8nWorkflowRow[];
  if (rows.length === 0) return N8N_WORKFLOWS;

  return rows.map(mapWorkflowRowToUi);
}

export async function fetchWorkflowExecutionsQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<WorkflowExecutionLog[]> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return WORKFLOW_EXECUTIONS;
  }

  const supabase = createClient();
  const [wfRes, logsRes] = await Promise.all([
    supabase.from("n8n_workflows").select("*").eq("workspace_id", workspaceId),
    supabase
      .from("n8n_execution_logs")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("executed_at", { ascending: false })
      .limit(50),
  ]);

  if (logsRes.error) throw new Error(logsRes.error.message);
  if (wfRes.error) throw new Error(wfRes.error.message);

  const logs = (logsRes.data ?? []) as N8nExecutionLogRow[];
  if (logs.length === 0) return WORKFLOW_EXECUTIONS;

  const wfById = new Map(
    ((wfRes.data ?? []) as N8nWorkflowRow[]).map((w) => [w.id, w])
  );
  return logs.map((l) => mapExecutionLogRowToUi(l, wfById));
}

export async function fetchWebhookEndpointsQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<WebhookEndpoint[]> {
  const workflows = await fetchWorkflowsQuery(workspaceId, isDemoMode);
  return buildWebhookEndpointsFromWorkflows(workflows);
}

export async function fetchSlackMappingsQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<SlackChannelMapping[]> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return SLACK_MAPPINGS;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("slack_routings")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  const rows = (data ?? []) as SlackRoutingRow[];
  if (rows.length === 0) return SLACK_MAPPINGS;

  return rows.map(mapSlackRoutingRowToUi);
}

export async function fetchIntegrationsBundleQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<{
  slackMappings: SlackChannelMapping[];
  integrations: IntegrationItem[];
}> {
  const [slackMappings, settings, apiKeys, workflows] = await Promise.all([
    fetchSlackMappingsQuery(workspaceId, isDemoMode),
    fetchWorkspaceSettingsQuery(workspaceId, isDemoMode),
    fetchApiKeysQuery(workspaceId, isDemoMode),
    fetchWorkflowsQuery(workspaceId, isDemoMode),
  ]);

  return {
    slackMappings,
    integrations: buildIntegrationsFromWorkspace({
      slackMappings,
      settings,
      apiKeys,
      workflows,
    }),
  };
}

export async function fetchTeamMembersQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<TeamMember[]> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return TEAM_MEMBERS;
  }

  const supabase = createClient();
  const [{ rows: members }, convsRes] = await Promise.all([
    fetchMembersMap(workspaceId),
    supabase
      .from("conversations")
      .select("assigned_to, status")
      .eq("workspace_id", workspaceId)
      .neq("status", "resolved"),
  ]);

  if (members.length === 0) return TEAM_MEMBERS;

  const activeThreadCountByMemberId = new Map<string, number>();
  for (const conv of convsRes.data ?? []) {
    if (conv.assigned_to) {
      activeThreadCountByMemberId.set(
        conv.assigned_to,
        (activeThreadCountByMemberId.get(conv.assigned_to) ?? 0) + 1
      );
    }
  }

  return members.map((m) =>
    mapTeamMemberRowToUi(m, activeThreadCountByMemberId)
  );
}

export async function fetchBillingSummaryQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<BillingSummary> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return BILLING_SUMMARY;
  }

  const supabase = createClient();
  const [subRes, invRes, membersRes] = await Promise.all([
    supabase
      .from("billing_subscriptions")
      .select("*")
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
    supabase
      .from("billing_invoices")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("billing_date", { ascending: false }),
    supabase
      .from("workspace_members")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId),
  ]);

  if (subRes.error) {
    // Support/Sales agents may not have admin billing RLS SELECT access; fall back safely
    return BILLING_SUMMARY;
  }

  const sub = (subRes.data as BillingSubscriptionRow | null) ?? null;
  if (!sub) return BILLING_SUMMARY;

  const invoices = (invRes.data ?? []) as BillingInvoiceRow[];
  return mapBillingToUi(sub, invoices, membersRes.count ?? 1);
}

export async function fetchWorkspaceSettingsQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<WorkspaceSettings> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return WORKSPACE_SETTINGS;
  }

  const supabase = createClient();
  const [wsRes, secRes] = await Promise.all([
    supabase
      .from("workspaces")
      .select("*")
      .eq("id", workspaceId)
      .maybeSingle(),
    supabase
      .from("workspace_secrets")
      .select(
        "id, workspace_id, llm_provider, default_model, byok_openai_key_last4, byok_anthropic_key_last4, n8n_base_url, n8n_ingestion_webhook_url, n8n_chat_webhook_url, n8n_resync_webhook_url, updated_by, updated_at"
      )
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
  ]);

  if (wsRes.error) throw new Error(wsRes.error.message);

  return mapWorkspaceAndSecretsToSettings(
    (wsRes.data as WorkspaceRow | null) ?? null,
    (secRes.data as unknown as WorkspaceSecretRow | null) ?? null
  );
}

export async function fetchApiKeysQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<WorkspaceApiKey[]> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return WORKSPACE_API_KEYS;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("workspace_api_keys")
    .select(
      "id, workspace_id, created_by, name, key_prefix, scope, revoked_at, last_used_at, created_at"
    )
    .eq("workspace_id", workspaceId)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    // Non-admin roles blocked by RLS shouldn't crash settings/integrations queries
    return [];
  }

  return ((data ?? []) as unknown as WorkspaceApiKeyRow[]).map(
    mapApiKeyRowToUi
  );
}

export async function fetchDashboardMetricsQuery(
  workspaceId: string,
  isDemoMode: boolean,
  range: "7d" | "30d" | "90d",
  channelFilter: "All" | ChannelType
): Promise<{
  summary: KpiSummary;
  series: DailyMetricPoint[];
  channels: ChannelMetric[];
  funnel: FunnelStageMetric[];
}> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return buildDashboardAnalyticsFromLiveTables({
      range,
      channelFilter,
      conversations: [],
      messages: [],
      contacts: [],
      deals: [],
      executions: [],
    });
  }

  const supabase = createClient();
  const [convsRes, msgsRes, contactsRes, dealsRes, execsRes] =
    await Promise.all([
      supabase
        .from("conversations")
        .select("*")
        .eq("workspace_id", workspaceId),
      supabase.from("messages").select("*").eq("workspace_id", workspaceId),
      supabase
        .from("contacts_leads")
        .select("*")
        .eq("workspace_id", workspaceId),
      supabase.from("deals").select("*").eq("workspace_id", workspaceId),
      supabase
        .from("n8n_execution_logs")
        .select("*")
        .eq("workspace_id", workspaceId)
        .limit(100),
    ]);

  if (convsRes.error) throw new Error(convsRes.error.message);
  if (contactsRes.error) throw new Error(contactsRes.error.message);
  if (dealsRes.error) throw new Error(dealsRes.error.message);

  return buildDashboardAnalyticsFromLiveTables({
    range,
    channelFilter,
    conversations: (convsRes.data ?? []) as ConversationRow[],
    messages: (msgsRes.data ?? []) as MessageRow[],
    contacts: (contactsRes.data ?? []) as ContactLeadRow[],
    deals: (dealsRes.data ?? []) as DealRow[],
    executions: (execsRes.data ?? []) as N8nExecutionLogRow[],
  });
}

export async function fetchActivityTimelineQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<ActivityFeedItem[]> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return buildActivityTimelineFromLiveTables({
      contacts: CONTACTS_LEADS,
      conversations: CONVERSATION_THREADS,
      executions: WORKFLOW_EXECUTIONS,
    });
  }

  const [contacts, conversations, executions] = await Promise.all([
    fetchContactsQuery(workspaceId, isDemoMode),
    fetchConversationsQuery(workspaceId, isDemoMode),
    fetchWorkflowExecutionsQuery(workspaceId, isDemoMode),
  ]);

  return buildActivityTimelineFromLiveTables({
    contacts,
    conversations,
    executions,
  });
}

export async function fetchNotificationsQuery(
  workspaceId: string,
  isDemoMode: boolean
): Promise<WorkspaceNotification[]> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return buildNotificationsFromLiveTables({
      conversations: CONVERSATION_THREADS,
      sources: KNOWLEDGE_SOURCES,
      executions: WORKFLOW_EXECUTIONS,
      billing: BILLING_SUMMARY,
    });
  }

  const [conversations, sources, executions, billing] = await Promise.all([
    fetchConversationsQuery(workspaceId, isDemoMode),
    fetchKnowledgeSourcesQuery(workspaceId, isDemoMode),
    fetchWorkflowExecutionsQuery(workspaceId, isDemoMode),
    fetchBillingSummaryQuery(workspaceId, isDemoMode),
  ]);

  return buildNotificationsFromLiveTables({
    conversations,
    sources,
    executions,
    billing,
  });
}
