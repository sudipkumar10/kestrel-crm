"use client";

import { createClient } from "@/lib/supabase/client";
import {
  channelToDb,
  dealStageToDb,
  isLiveSupabaseWorkspace,
  isUuid,
  knowledgeSourceTypeToDb,
  stageDefaultProbability,
  taskPriorityToDb,
  taskStatusToDb,
  workflowTriggerToDb,
} from "@/lib/crm/mappers";
import type {
  AiPersonaConfig,
  ContactLead,
  ContactNote,
  ConversationMessage,
  DealItem,
  DealStage,
  KnowledgeSource,
  SlackChannelMapping,
  TaskItem,
  TaskStatus,
  WorkflowExecutionLog,
  WorkflowItem,
} from "@/types/crm";
import type { Json } from "@/types/database";

export async function createContactLeadMutation(
  workspaceId: string,
  isDemoMode: boolean,
  lead: ContactLead
): Promise<ContactLead> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return lead;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("contacts_leads")
    .insert({
      workspace_id: workspaceId,
      full_name: lead.name,
      title: lead.title,
      company: lead.company,
      niche: lead.niche,
      email: lead.email,
      phone: lead.phone === "—" ? null : lead.phone,
      channel: channelToDb(lead.channel),
      lead_score: lead.leadScore,
      deal_stage: dealStageToDb(lead.dealStage),
      estimated_value: lead.estimatedValue,
      ai_status: lead.aiStatus,
      handoff_status: lead.handoffStatus,
      ai_action: lead.aiAction,
      slack_channel: lead.slackChannel,
      ai_summary: lead.aiSummary,
      notes: lead.notes as unknown as Json,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return { ...lead, id: data.id };
}

export async function updateContactLeadStageMutation(
  workspaceId: string,
  isDemoMode: boolean,
  contactId: string,
  dealStage: DealStage
): Promise<void> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode) || !isUuid(contactId)) {
    return;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("contacts_leads")
    .update({
      deal_stage: dealStageToDb(dealStage),
      last_activity_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId)
    .eq("id", contactId);

  if (error) throw new Error(error.message);
}

export async function batchUpdateContactStageMutation(
  workspaceId: string,
  isDemoMode: boolean,
  contactIds: string[],
  dealStage: DealStage
): Promise<void> {
  const uuidIds = contactIds.filter(isUuid);
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode) || uuidIds.length === 0) {
    return;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("contacts_leads")
    .update({
      deal_stage: dealStageToDb(dealStage),
      last_activity_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId)
    .in("id", uuidIds);

  if (error) throw new Error(error.message);
}

export async function addContactNoteMutation(
  workspaceId: string,
  isDemoMode: boolean,
  contactId: string,
  nextNotes: ContactNote[]
): Promise<void> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode) || !isUuid(contactId)) {
    return;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("contacts_leads")
    .update({
      notes: nextNotes as unknown as Json,
      last_activity_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId)
    .eq("id", contactId);

  if (error) throw new Error(error.message);
}

export async function deleteContactsMutation(
  workspaceId: string,
  isDemoMode: boolean,
  contactIds: string[]
): Promise<void> {
  const uuidIds = contactIds.filter(isUuid);
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode) || uuidIds.length === 0) {
    return;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("contacts_leads")
    .delete()
    .eq("workspace_id", workspaceId)
    .in("id", uuidIds);

  if (error) throw new Error(error.message);
}

export async function createDealMutation(
  workspaceId: string,
  isDemoMode: boolean,
  deal: DealItem,
  position = 0
): Promise<DealItem> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return deal;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("deals")
    .insert({
      workspace_id: workspaceId,
      title: deal.title,
      company: deal.company,
      niche: deal.niche,
      stage: dealStageToDb(deal.stage),
      value: deal.value,
      win_probability: deal.probability,
      position,
      ai_assisted: deal.aiAssisted,
      notes: deal.notes,
      expected_close_date: deal.closeDate,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return { ...deal, id: data.id };
}

export async function moveDealStageMutation(
  workspaceId: string,
  isDemoMode: boolean,
  dealId: string,
  nextStage: DealStage,
  position?: number
): Promise<void> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode) || !isUuid(dealId)) {
    return;
  }

  const supabase = createClient();
  const updatePayload: {
    stage: ReturnType<typeof dealStageToDb>;
    win_probability: number;
    position?: number;
  } = {
    stage: dealStageToDb(nextStage),
    win_probability: stageDefaultProbability(nextStage),
  };
  if (typeof position === "number") {
    updatePayload.position = position;
  }

  const { error } = await supabase
    .from("deals")
    .update(updatePayload)
    .eq("workspace_id", workspaceId)
    .eq("id", dealId);

  if (error) throw new Error(error.message);
}

export async function updateDealDetailsMutation(
  workspaceId: string,
  isDemoMode: boolean,
  dealId: string,
  patch: { notes?: string; stage?: DealStage }
): Promise<void> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode) || !isUuid(dealId)) {
    return;
  }

  const supabase = createClient();
  const payload: {
    notes?: string;
    stage?: ReturnType<typeof dealStageToDb>;
    win_probability?: number;
  } = {};
  if (typeof patch.notes === "string") payload.notes = patch.notes;
  if (patch.stage) {
    payload.stage = dealStageToDb(patch.stage);
    payload.win_probability = stageDefaultProbability(patch.stage);
  }

  const { error } = await supabase
    .from("deals")
    .update(payload)
    .eq("workspace_id", workspaceId)
    .eq("id", dealId);

  if (error) throw new Error(error.message);
}

export async function sendConversationMessageMutation(
  workspaceId: string,
  isDemoMode: boolean,
  conversationId: string,
  message: ConversationMessage
): Promise<ConversationMessage> {
  if (
    !isLiveSupabaseWorkspace(workspaceId, isDemoMode) ||
    !isUuid(conversationId)
  ) {
    return message;
  }

  const supabase = createClient();
  const nowIso = new Date().toISOString();
  const senderRole =
    message.sender === "user"
      ? "user"
      : message.sender === "ai"
      ? "ai_agent"
      : "human_agent";

  const metadata: Record<string, unknown> = {};
  if (message.attachmentLabel) metadata.attachmentLabel = message.attachmentLabel;
  if (message.eventBanner) metadata.eventBanner = message.eventBanner;
  if (typeof message.confidence === "number") {
    metadata.confidence = message.confidence;
  }

  const { data: inserted, error: msgErr } = await supabase
    .from("messages")
    .insert({
      workspace_id: workspaceId,
      conversation_id: conversationId,
      sender_role: senderRole,
      sender_name: message.senderName,
      content_markdown: message.body,
      citations: (message.citations ?? []) as unknown as Json,
      metadata: metadata as unknown as Json,
    })
    .select("id")
    .single();

  if (msgErr) throw new Error(msgErr.message);

  const { error: convErr } = await supabase
    .from("conversations")
    .update({
      last_message_at: nowIso,
      unread: false,
    })
    .eq("workspace_id", workspaceId)
    .eq("id", conversationId);

  if (convErr) throw new Error(convErr.message);
  return { ...message, id: inserted.id };
}

export async function toggleConversationAiPauseMutation(
  workspaceId: string,
  isDemoMode: boolean,
  conversationId: string,
  nextPaused: boolean,
  systemMessage: ConversationMessage
): Promise<ConversationMessage> {
  if (
    !isLiveSupabaseWorkspace(workspaceId, isDemoMode) ||
    !isUuid(conversationId)
  ) {
    return systemMessage;
  }

  const supabase = createClient();
  const nowIso = new Date().toISOString();

  const { error: convErr } = await supabase
    .from("conversations")
    .update({
      ai_paused: nextPaused,
      status: nextPaused ? "pending_handoff" : "ai_handled",
      last_message_at: nowIso,
    })
    .eq("workspace_id", workspaceId)
    .eq("id", conversationId);

  if (convErr) throw new Error(convErr.message);

  const { data: inserted, error: msgErr } = await supabase
    .from("messages")
    .insert({
      workspace_id: workspaceId,
      conversation_id: conversationId,
      sender_role: "system",
      sender_name: systemMessage.senderName,
      content_markdown: systemMessage.body,
      metadata: {
        eventBanner: systemMessage.eventBanner ?? null,
      } as unknown as Json,
    })
    .select("id")
    .single();

  if (msgErr) throw new Error(msgErr.message);
  return { ...systemMessage, id: inserted.id };
}

export async function escalateConversationToSlackMutation(
  workspaceId: string,
  isDemoMode: boolean,
  conversationId: string,
  slackChannel: string,
  systemMessage: ConversationMessage
): Promise<ConversationMessage> {
  if (
    !isLiveSupabaseWorkspace(workspaceId, isDemoMode) ||
    !isUuid(conversationId)
  ) {
    return systemMessage;
  }

  const supabase = createClient();
  const nowIso = new Date().toISOString();

  const { error: convErr } = await supabase
    .from("conversations")
    .update({
      status: "escalated_slack",
      ai_paused: true,
      slack_channel: slackChannel,
      unread: false,
      last_message_at: nowIso,
    })
    .eq("workspace_id", workspaceId)
    .eq("id", conversationId);

  if (convErr) throw new Error(convErr.message);

  const { data: inserted, error: msgErr } = await supabase
    .from("messages")
    .insert({
      workspace_id: workspaceId,
      conversation_id: conversationId,
      sender_role: "system",
      sender_name: systemMessage.senderName,
      content_markdown: systemMessage.body,
      metadata: {
        eventBanner: systemMessage.eventBanner ?? null,
      } as unknown as Json,
    })
    .select("id")
    .single();

  if (msgErr) throw new Error(msgErr.message);
  return { ...systemMessage, id: inserted.id };
}

export async function markConversationReadMutation(
  workspaceId: string,
  isDemoMode: boolean,
  conversationId: string
): Promise<void> {
  if (
    !isLiveSupabaseWorkspace(workspaceId, isDemoMode) ||
    !isUuid(conversationId)
  ) {
    return;
  }

  const supabase = createClient();
  await supabase
    .from("conversations")
    .update({ unread: false })
    .eq("workspace_id", workspaceId)
    .eq("id", conversationId);
}

export async function createTaskMutation(
  workspaceId: string,
  isDemoMode: boolean,
  task: TaskItem
): Promise<TaskItem> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return task;
  }

  const supabase = createClient();
  const taskTypeValue =
    task.priority === "Urgent" ? `Urgent:${task.type}` : task.type;

  const { data, error } = await supabase
    .from("tasks")
    .insert({
      workspace_id: workspaceId,
      title: task.title,
      description: task.description,
      status: taskStatusToDb(task.status),
      priority: taskPriorityToDb(task.priority),
      task_type: taskTypeValue,
      is_ai_generated: task.aiGenerated,
      due_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return { ...task, id: data.id };
}

export async function toggleTaskStatusMutation(
  workspaceId: string,
  isDemoMode: boolean,
  taskId: string,
  nextStatus: TaskStatus
): Promise<void> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode) || !isUuid(taskId)) {
    return;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("tasks")
    .update({
      status: taskStatusToDb(nextStatus),
      completed_at:
        nextStatus === "Completed" ? new Date().toISOString() : null,
    })
    .eq("workspace_id", workspaceId)
    .eq("id", taskId);

  if (error) throw new Error(error.message);
}

export async function createKnowledgeSourceMutation(
  workspaceId: string,
  isDemoMode: boolean,
  source: KnowledgeSource
): Promise<KnowledgeSource> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return source;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("knowledge_sources")
    .insert({
      workspace_id: workspaceId,
      name: source.title,
      source_type: knowledgeSourceTypeToDb(source.type),
      source_url: source.urlOrPath,
      sync_status: "indexed",
      auto_sync: source.syncFrequency !== "Manual",
      sync_frequency: source.syncFrequency,
      chunk_count: Math.max(12, source.chunks),
      size_label: source.sizeLabel,
      last_synced_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  // Seed initial preview chunk so Chunk Inspector works immediately
  await supabase.from("document_chunks").insert({
    workspace_id: workspaceId,
    source_id: data.id,
    chunk_index: 1,
    content: `Indexed knowledge segment for ${source.title} (${source.urlOrPath}). Ready for RAG semantic retrieval and citation grounding.`,
    metadata: {
      sectionTag: "Overview",
      tokens: 148,
      similarity: 0.94,
    },
  });

  return {
    ...source,
    id: data.id,
    status: source.syncFrequency === "Manual" ? "Indexed" : "Auto-synced",
    chunks: Math.max(12, source.chunks),
  };
}

export async function resyncKnowledgeSourceMutation(
  workspaceId: string,
  isDemoMode: boolean,
  sourceId: string,
  currentChunks: number
): Promise<void> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode) || !isUuid(sourceId)) {
    return;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("knowledge_sources")
    .update({
      sync_status: "indexed",
      chunk_count: currentChunks > 0 ? currentChunks : 48,
      last_synced_at: new Date().toISOString(),
      error_message: null,
    })
    .eq("workspace_id", workspaceId)
    .eq("id", sourceId);

  if (error) throw new Error(error.message);
}

export async function deleteKnowledgeSourceMutation(
  workspaceId: string,
  isDemoMode: boolean,
  sourceId: string
): Promise<void> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode) || !isUuid(sourceId)) {
    return;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("knowledge_sources")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("id", sourceId);

  if (error) throw new Error(error.message);
}

export async function saveAgentPersonaMutation(
  workspaceId: string,
  isDemoMode: boolean,
  config: AiPersonaConfig
): Promise<void> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return;
  }

  const supabase = createClient();
  const sourceUuids = config.sourceScopes.filter(isUuid);

  const { error } = await supabase.from("agent_configs").upsert(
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
      slack_alert_channel: config.slackAlertChannel,
      sync_qualified_leads: config.crmSyncEnabled,
      escalation_rules: config.escalationRules as unknown as Json,
    },
    { onConflict: "workspace_id" }
  );

  if (error) throw new Error(error.message);
}

export async function toggleWorkflowActiveMutation(
  workspaceId: string,
  isDemoMode: boolean,
  workflowId: string,
  isActive: boolean
): Promise<void> {
  if (
    !isLiveSupabaseWorkspace(workspaceId, isDemoMode) ||
    !isUuid(workflowId)
  ) {
    return;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("n8n_workflows")
    .update({ is_active: isActive })
    .eq("workspace_id", workspaceId)
    .eq("id", workflowId);

  if (error) throw new Error(error.message);
}

export async function createWorkflowMutation(
  workspaceId: string,
  isDemoMode: boolean,
  wf: WorkflowItem
): Promise<WorkflowItem> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return wf;
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("n8n_workflows")
    .insert({
      workspace_id: workspaceId,
      name: wf.name,
      description: wf.description,
      trigger_type: workflowTriggerToDb(wf.triggerType),
      trigger_label: wf.trigger,
      steps_pipeline: wf.pipelineSteps as unknown as Json,
      webhook_url: wf.webhookUrl,
      is_active: wf.active,
      run_count: 0,
      success_rate_pct: 100,
      avg_duration_ms: wf.avgDurationMs,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return { ...wf, id: data.id };
}

export async function updateWorkflowConfigMutation(
  workspaceId: string,
  isDemoMode: boolean,
  wf: WorkflowItem
): Promise<void> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode) || !isUuid(wf.id)) {
    return;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("n8n_workflows")
    .update({
      name: wf.name,
      description: wf.description,
      trigger_type: workflowTriggerToDb(wf.triggerType),
      trigger_label: wf.trigger,
      steps_pipeline: wf.pipelineSteps as unknown as Json,
      webhook_url: wf.webhookUrl,
      is_active: wf.active,
    })
    .eq("workspace_id", workspaceId)
    .eq("id", wf.id);

  if (error) throw new Error(error.message);
}

export async function insertWorkflowExecutionLogMutation(
  workspaceId: string,
  isDemoMode: boolean,
  log: WorkflowExecutionLog,
  currentRunsLast30d: number
): Promise<WorkflowExecutionLog> {
  if (
    !isLiveSupabaseWorkspace(workspaceId, isDemoMode) ||
    !isUuid(log.workflowId)
  ) {
    return log;
  }

  const supabase = createClient();
  const statusDb =
    log.status === "Warning"
      ? "warning"
      : log.status === "Failed"
      ? "failed"
      : "success";

  const { data, error } = await supabase
    .from("n8n_execution_logs")
    .insert({
      workspace_id: workspaceId,
      workflow_id: log.workflowId,
      status: statusDb,
      trigger_source: log.triggerSource,
      duration_ms: log.durationMs,
      request_payload: (log.payload.request ?? log.payload) as unknown as Json,
      response_payload: (log.payload.response ?? { status: "ok" }) as unknown as Json,
      error_message: log.errorMessage ?? null,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  await supabase
    .from("n8n_workflows")
    .update({
      run_count: currentRunsLast30d + 1,
      last_run_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId)
    .eq("id", log.workflowId);

  return { ...log, id: data.id };
}

export async function saveSlackRoutingMutation(
  workspaceId: string,
  isDemoMode: boolean,
  mapping: SlackChannelMapping
): Promise<SlackChannelMapping> {
  if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
    return mapping;
  }

  const supabase = createClient();
  if (isUuid(mapping.id)) {
    const { error } = await supabase
      .from("slack_routings")
      .update({
        slack_channel: mapping.slackChannel,
        purpose: mapping.purpose,
        event_type: mapping.eventType,
        routing_rule: mapping.routingRule,
        agent_behavior: mapping.agentBehavior,
        is_active: mapping.active,
      })
      .eq("workspace_id", workspaceId)
      .eq("id", mapping.id);

    if (error) throw new Error(error.message);
    return mapping;
  }

  const { data, error } = await supabase
    .from("slack_routings")
    .insert({
      workspace_id: workspaceId,
      slack_channel: mapping.slackChannel,
      purpose: mapping.purpose,
      event_type: mapping.eventType,
      routing_rule: mapping.routingRule,
      agent_behavior: mapping.agentBehavior,
      is_active: mapping.active,
      messages_forwarded_30d: mapping.messagesForwarded30d,
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return { ...mapping, id: data.id };
}

export async function toggleSlackRoutingMutation(
  workspaceId: string,
  isDemoMode: boolean,
  routingId: string,
  isActive: boolean
): Promise<void> {
  if (
    !isLiveSupabaseWorkspace(workspaceId, isDemoMode) ||
    !isUuid(routingId)
  ) {
    return;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("slack_routings")
    .update({ is_active: isActive })
    .eq("workspace_id", workspaceId)
    .eq("id", routingId);

  if (error) throw new Error(error.message);
}
