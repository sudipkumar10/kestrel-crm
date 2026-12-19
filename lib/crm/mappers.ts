import {
  DEFAULT_INTEGRATION_CATALOG,
  EMPTY_AI_PERSONA_CONFIG,
  EMPTY_BILLING_SUMMARY,
  EMPTY_CHANNEL_METRICS,
  EMPTY_CONVERSION_FUNNEL,
  EMPTY_KPI_SUMMARY,
  EMPTY_WORKSPACE_SETTINGS,
} from "@/lib/crm/defaults";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type {
  ActivityFeedItem,
  AiLeadStatus,
  AiPersonaConfig,
  BillingSummary,
  ChannelMetric,
  ChannelType,
  ContactLead,
  ContactNote,
  ConversationEventBanner,
  ConversationMessage,
  ConversationThread,
  DailyMetricPoint,
  DealItem,
  DealStage,
  EscalationRule,
  FunnelStageMetric,
  InboxBucket,
  IntegrationItem,
  InvoiceRecord,
  KnowledgeChunkPreview,
  KnowledgeSource,
  KnowledgeSourceType,
  KnowledgeSyncStatus,
  KpiSummary,
  LeadHandoffStatus,
  ModulePermission,
  RagCitation,
  SlackChannelMapping,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TeamMember,
  TeamRole,
  WebhookEndpoint,
  WorkflowExecutionLog,
  WorkflowExecutionStatus,
  WorkflowIconKey,
  WorkflowItem,
  WorkflowTriggerType,
  WorkspaceApiKey,
  WorkspaceNotification,
  WorkspaceSettings,
} from "@/types/crm";
import type {
  AgentConfigRow,
  ApiKeyScope,
  BillingCycle,
  BillingInvoiceRow,
  BillingPlanTier,
  BillingSubscriptionRow,
  ContactLeadRow,
  ConversationRow,
  ConversationStatus,
  CrmChannel,
  CrmDealStage,
  CrmTaskPriority,
  CrmTaskStatus,
  DealRow,
  DocumentChunkRow,
  KnowledgeSourceDbType,
  KnowledgeSourceRow,
  KnowledgeSyncDbStatus,
  LlmProvider,
  MessageRow,
  N8nExecutionLogRow,
  N8nExecutionStatus,
  N8nTriggerType,
  N8nWorkflowRow,
  SlackRoutingRow,
  TaskRow,
  WorkspaceApiKeyRow,
  WorkspaceMemberRole,
  WorkspaceMemberRow,
  WorkspaceRow,
  WorkspaceSecretRow,
} from "@/types/database";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): boolean {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function isLiveSupabaseWorkspace(
  workspaceId: string | null | undefined,
  isDemoMode: boolean
): workspaceId is string {
  return isSupabaseConfigured() && !isDemoMode && isUuid(workspaceId);
}

export function computeInitials(name: string, email?: string | null): string {
  const cleaned = name.trim();
  if (cleaned) {
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return cleaned.slice(0, 2).toUpperCase();
  }
  if (email) return email.slice(0, 2).toUpperCase();
  return "KC";
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffMs = Date.now() - ts;
  if (diffMs < 60_000) return "Just now";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "Yesterday";
  if (days < 14) return `${days}d ago`;
  return new Date(ts).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function formatIsoDate(iso: string | null | undefined): string {
  if (!iso) return new Date().toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso.slice(0, 10);
  return new Date(parsed).toISOString().slice(0, 10);
}

export function dealStageToUi(stage: CrmDealStage): DealStage {
  switch (stage) {
    case "new_lead":
      return "New Lead";
    case "qualified":
      return "Qualified";
    case "proposal_sent":
      return "Proposal Sent";
    case "negotiation":
      return "Negotiation";
    case "closed_won":
      return "Closed Won";
  }
}

export function dealStageToDb(stage: DealStage): CrmDealStage {
  switch (stage) {
    case "New Lead":
      return "new_lead";
    case "Qualified":
      return "qualified";
    case "Proposal Sent":
      return "proposal_sent";
    case "Negotiation":
      return "negotiation";
    case "Closed Won":
      return "closed_won";
  }
}

export function stageDefaultProbability(stage: DealStage): number {
  switch (stage) {
    case "New Lead":
      return 20;
    case "Qualified":
      return 45;
    case "Proposal Sent":
      return 65;
    case "Negotiation":
      return 85;
    case "Closed Won":
      return 100;
  }
}

export function channelToUi(channel: CrmChannel): ChannelType {
  switch (channel) {
    case "slack":
      return "Slack Connect";
    case "web":
      return "Web Chat";
    case "email":
      return "Email";
    case "api":
      return "Docs & Help";
  }
}

export function channelToDb(channel: ChannelType): CrmChannel {
  switch (channel) {
    case "Slack Connect":
      return "slack";
    case "Email":
      return "email";
    case "Docs & Help":
      return "api";
    case "Web Chat":
    case "WhatsApp":
    default:
      return "web";
  }
}

export function teamRoleToUi(role: WorkspaceMemberRole): TeamRole {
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
  }
}

export function teamRoleToDb(role: TeamRole): WorkspaceMemberRole {
  switch (role) {
    case "Super Admin":
      return "super_admin";
    case "Team Admin":
      return "team_admin";
    case "Sales Manager":
      return "sales_manager";
    case "AI Engineer":
      return "ai_engineer";
    case "Support Agent":
      return "support_agent";
  }
}

export function apiKeyScopeToUi(scope: ApiKeyScope): WorkspaceApiKey["scope"] {
  switch (scope) {
    case "read_only":
      return "Read Only";
    case "webhook_ingestion":
      return "Webhook Ingestion";
    case "read_write":
    default:
      return "Read / Write";
  }
}

export function apiKeyScopeToDb(scope: WorkspaceApiKey["scope"]): ApiKeyScope {
  switch (scope) {
    case "Read Only":
      return "read_only";
    case "Webhook Ingestion":
      return "webhook_ingestion";
    case "Read / Write":
    default:
      return "read_write";
  }
}

export function llmProviderToUi(
  provider: LlmProvider
): WorkspaceSettings["llmProvider"] {
  switch (provider) {
    case "anthropic":
      return "Anthropic";
    case "gemini":
      return "Google Gemini";
    case "openai":
    default:
      return "OpenAI";
  }
}

export function llmProviderToDb(
  provider: WorkspaceSettings["llmProvider"]
): LlmProvider {
  switch (provider) {
    case "Anthropic":
      return "anthropic";
    case "Google Gemini":
      return "gemini";
    case "OpenAI":
    default:
      return "openai";
  }
}

export function knowledgeSourceTypeToUi(
  type: KnowledgeSourceDbType
): KnowledgeSourceType {
  switch (type) {
    case "website_url":
      return "Website";
    case "notion":
      return "Notion";
    case "api":
      return "REST API";
    case "pdf":
    case "doc":
    default:
      return "PDF Document";
  }
}

export function knowledgeSourceTypeToDb(
  type: KnowledgeSourceType
): KnowledgeSourceDbType {
  switch (type) {
    case "Website":
      return "website_url";
    case "Notion":
      return "notion";
    case "REST API":
      return "api";
    case "PDF Document":
    default:
      return "pdf";
  }
}

export function knowledgeStatusToUi(
  row: Pick<KnowledgeSourceRow, "sync_status" | "auto_sync" | "sync_frequency">
): KnowledgeSyncStatus {
  if (row.sync_status === "syncing") return "Syncing";
  if (row.sync_status === "error") return "Error";
  if (row.auto_sync && row.sync_frequency !== "Manual") return "Auto-synced";
  return "Indexed";
}

export function knowledgeStatusToDb(
  status: KnowledgeSyncStatus
): KnowledgeSyncDbStatus {
  if (status === "Syncing") return "syncing";
  if (status === "Error") return "error";
  return "indexed";
}

export function taskStatusToUi(status: CrmTaskStatus): TaskStatus {
  switch (status) {
    case "completed":
      return "Completed";
    case "escalation_followup":
      return "In Progress";
    case "open":
    default:
      return "Open";
  }
}

export function taskStatusToDb(status: TaskStatus): CrmTaskStatus {
  switch (status) {
    case "Completed":
      return "completed";
    case "In Progress":
      return "escalation_followup";
    case "Open":
    default:
      return "open";
  }
}

export function taskPriorityToUi(
  priority: CrmTaskPriority,
  taskType?: string | null
): TaskPriority {
  if (priority === "high" && taskType?.startsWith("Urgent:")) {
    return "Urgent";
  }
  switch (priority) {
    case "high":
      return "High";
    case "low":
      return "Low";
    case "medium":
    default:
      return "Medium";
  }
}

export function taskPriorityToDb(priority: TaskPriority): CrmTaskPriority {
  switch (priority) {
    case "Urgent":
    case "High":
      return "high";
    case "Low":
      return "low";
    case "Medium":
    default:
      return "medium";
  }
}

export function workflowTriggerToUi(
  trigger: N8nTriggerType
): WorkflowTriggerType {
  switch (trigger) {
    case "slack_event":
      return "Slack Event";
    case "cron":
      return "Cron / Scheduled";
    case "webhook":
    default:
      return "Webhook";
  }
}

export function workflowTriggerToDb(
  trigger: WorkflowTriggerType
): N8nTriggerType {
  switch (trigger) {
    case "Slack Event":
      return "slack_event";
    case "Cron / Scheduled":
      return "cron";
    case "Webhook":
    default:
      return "webhook";
  }
}

export function executionStatusToUi(
  status: N8nExecutionStatus
): WorkflowExecutionStatus {
  switch (status) {
    case "warning":
      return "Warning";
    case "failed":
      return "Failed";
    case "success":
    default:
      return "Success";
  }
}

export function mapContactRowToUi(
  row: ContactLeadRow,
  memberById: Map<string, WorkspaceMemberRow>
): ContactLead {
  const ownerMember = row.owner_id ? memberById.get(row.owner_id) : undefined;
  const rawNotes = Array.isArray(row.notes) ? row.notes : [];
  const notes: ContactNote[] = rawNotes
    .map((n, idx) => {
      const obj = n as Record<string, unknown>;
      return {
        id: typeof obj.id === "string" ? obj.id : `note-${idx}`,
        author: typeof obj.author === "string" ? obj.author : "Account Owner",
        timestamp:
          typeof obj.timestamp === "string" ? obj.timestamp : "Recently",
        body: typeof obj.body === "string" ? obj.body : "",
      };
    })
    .filter((n) => n.body.length > 0);

  return {
    id: row.id,
    name: row.full_name,
    initials: computeInitials(row.full_name, row.email),
    title: row.title ?? "Enterprise Contact",
    company: row.company,
    niche: row.niche ?? "Enterprise SaaS",
    email: row.email,
    phone: row.phone ?? "—",
    leadScore: row.lead_score,
    dealStage: dealStageToUi(row.deal_stage),
    estimatedValue: Number(row.estimated_value ?? 0),
    owner: ownerMember?.full_name ?? "Kestrel AI",
    aiStatus: (row.ai_status as AiLeadStatus) || "AI Qualifying",
    handoffStatus: (row.handoff_status as LeadHandoffStatus) || "In Progress",
    aiAction: row.ai_action ?? "AI qualification active",
    slackChannel: row.slack_channel ?? "#sales-escalations",
    aiSummary:
      row.ai_summary ??
      "Inbound prospect captured and scored by Kestrel Concierge.",
    channel: channelToUi(row.channel),
    lastActivity: formatRelativeTime(row.last_activity_at),
    createdAt: formatIsoDate(row.created_at),
    notes,
  };
}

export function mapDealRowToUi(
  row: DealRow,
  memberById: Map<string, WorkspaceMemberRow>,
  contactById: Map<string, ContactLeadRow>
): DealItem {
  const ownerMember = row.owner_id ? memberById.get(row.owner_id) : undefined;
  const contact = row.contact_id ? contactById.get(row.contact_id) : undefined;

  return {
    id: row.id,
    title: row.title,
    company: row.company,
    niche: row.niche ?? contact?.niche ?? "Enterprise SaaS",
    contactName: contact?.full_name ?? row.company,
    contactEmail: contact?.email ?? "",
    stage: dealStageToUi(row.stage),
    value: Number(row.value ?? 0),
    probability: row.win_probability,
    owner: ownerMember?.full_name ?? "Unassigned",
    closeDate: row.expected_close_date ?? formatIsoDate(row.created_at),
    aiAssisted: row.ai_assisted,
    lastTouch: formatRelativeTime(row.updated_at),
    notes: row.notes ?? "",
  };
}

export function mapMessageRowToUi(row: MessageRow): ConversationMessage {
  const sender: ConversationMessage["sender"] =
    row.sender_role === "user"
      ? "user"
      : row.sender_role === "ai_agent"
      ? "ai"
      : "human";

  const rawCitations = Array.isArray(row.citations) ? row.citations : [];
  const citations: RagCitation[] = rawCitations
    .map((c) => {
      const obj = c as Record<string, unknown>;
      return {
        sourceId: typeof obj.sourceId === "string" ? obj.sourceId : "kb",
        title: typeof obj.title === "string" ? obj.title : "Knowledge Source",
        sourceType:
          (obj.sourceType as KnowledgeSourceType) || "PDF Document",
        excerpt: typeof obj.excerpt === "string" ? obj.excerpt : "",
        relevance: typeof obj.relevance === "number" ? obj.relevance : 0.85,
      };
    })
    .filter((c) => c.title.length > 0);

  const meta =
    row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
      ? (row.metadata as Record<string, unknown>)
      : {};

  const eventBanner =
    meta.eventBanner && typeof meta.eventBanner === "object"
      ? (meta.eventBanner as unknown as ConversationEventBanner)
      : undefined;

  const attachmentLabel =
    typeof meta.attachmentLabel === "string"
      ? meta.attachmentLabel
      : undefined;

  const confidence =
    typeof meta.confidence === "number" ? meta.confidence : undefined;

  return {
    id: row.id,
    sender,
    senderName:
      row.sender_name ??
      (sender === "ai"
        ? "Kestrel Concierge"
        : sender === "human"
        ? "Support Specialist"
        : "Visitor"),
    timestamp: formatRelativeTime(row.created_at),
    body: row.content_markdown,
    confidence,
    citations: citations.length > 0 ? citations : undefined,
    eventBanner,
    attachmentLabel,
  };
}

function conversationStatusToUi(
  status: ConversationStatus
): {
  status: ConversationThread["status"];
  bucket: InboxBucket;
} {
  switch (status) {
    case "escalated_slack":
      return { status: "Needs Escalation", bucket: "Escalated to Slack" };
    case "pending_handoff":
      return { status: "Human Assigned", bucket: "Pending Hand-off" };
    case "resolved":
      return { status: "Resolved", bucket: "AI Handled" };
    case "ai_handled":
    default:
      return { status: "AI Active", bucket: "AI Handled" };
  }
}

export function mapConversationWithMessagesToUi(
  conv: ConversationRow,
  msgRows: MessageRow[],
  contactById: Map<string, ContactLeadRow>,
  memberById: Map<string, WorkspaceMemberRow>
): ConversationThread {
  const contact = conv.contact_id ? contactById.get(conv.contact_id) : undefined;
  const assignee = conv.assigned_to
    ? memberById.get(conv.assigned_to)
    : undefined;
  const { status, bucket } = conversationStatusToUi(conv.status);
  const contactName = contact?.full_name ?? "Inbound Visitor";

  return {
    id: conv.id,
    contactId: conv.contact_id ?? "",
    contactName,
    contactInitials: computeInitials(contactName, contact?.email),
    company: contact?.company ?? "Prospect",
    contactTitle: contact?.title ?? "",
    contactEmail: contact?.email ?? "",
    channel: channelToUi(conv.channel),
    status: conv.ai_paused && status === "AI Active" ? "Human Assigned" : status,
    inboxBucket: bucket,
    intent: conv.intent ?? "General inquiry",
    confidence: Number(conv.confidence_score ?? 0),
    leadScore: contact?.lead_score ?? 0,
    estimatedValue: Number(contact?.estimated_value ?? 0),
    pipelineStage: contact ? dealStageToUi(contact.deal_stage) : "New Lead",
    crmSynced: Boolean(contact),
    assignedTo: assignee?.full_name ?? "Kestrel AI",
    slackChannel: conv.slack_channel ?? contact?.slack_channel ?? "#sales-escalations",
    workflowName:
      conv.status === "escalated_slack"
        ? "Slack Escalation Router"
        : "RAG Concierge Qualification",
    escalationTrigger:
      conv.escalation_trigger ?? "Confidence threshold & deal intent",
    aiPaused: conv.ai_paused,
    updatedAt: formatRelativeTime(conv.last_message_at),
    unread: conv.unread,
    messages: msgRows.map(mapMessageRowToUi),
  };
}

export function mapTaskRowToUi(
  row: TaskRow,
  memberById: Map<string, WorkspaceMemberRow>,
  contactById: Map<string, ContactLeadRow>,
  dealById: Map<string, DealRow>
): TaskItem {
  const assignee = row.assigned_to
    ? memberById.get(row.assigned_to)
    : undefined;
  const contact = row.contact_id ? contactById.get(row.contact_id) : undefined;
  const deal = row.deal_id ? dealById.get(row.deal_id) : undefined;

  const dueTs = row.due_at ? Date.parse(row.due_at) : Date.now();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const tomorrowStart = todayStart.getTime() + 24 * 60 * 60 * 1000;

  let dueBucket: TaskItem["dueBucket"] = "Upcoming";
  if (row.status !== "completed" && dueTs < todayStart.getTime()) {
    dueBucket = "Overdue";
  } else if (dueTs < tomorrowStart) {
    dueBucket = "Today";
  }

  const rawType = row.task_type.replace(/^Urgent:/, "").trim();
  const taskType: TaskItem["type"] =
    rawType === "Escalation Review" ||
    rawType === "Proposal" ||
    rawType === "Onboarding" ||
    rawType === "Follow-up"
      ? rawType
      : "Follow-up";

  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    dueDate: row.due_at
      ? new Date(row.due_at).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        })
      : "Today",
    dueBucket,
    priority: taskPriorityToUi(row.priority, row.task_type),
    status: taskStatusToUi(row.status),
    assignee: assignee?.full_name ?? "Unassigned",
    relatedCompany: deal?.company ?? contact?.company ?? "",
    relatedContact: contact?.full_name ?? "",
    relatedDeal: deal?.title,
    type: taskType,
    aiGenerated: row.is_ai_generated,
  };
}

export function mapKnowledgeSourceRowToUi(
  row: KnowledgeSourceRow
): KnowledgeSource {
  return {
    id: row.id,
    title: row.name,
    type: knowledgeSourceTypeToUi(row.source_type),
    urlOrPath: row.source_url,
    chunks: row.chunk_count,
    status: knowledgeStatusToUi(row),
    lastSyncedAt: formatRelativeTime(row.last_synced_at ?? row.created_at),
    sizeLabel: row.size_label ?? `${Math.max(1, row.chunk_count)} chunks`,
    syncFrequency: row.sync_frequency,
    crawlSubpages: row.source_type === "website_url",
  };
}

export function mapDocumentChunksToUi(
  rows: DocumentChunkRow[]
): Record<string, KnowledgeChunkPreview[]> {
  const grouped: Record<string, KnowledgeChunkPreview[]> = {};
  for (const row of rows) {
    const meta =
      row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : {};
    const sectionTag =
      typeof meta.sectionTag === "string"
        ? meta.sectionTag
        : typeof meta.section === "string"
        ? meta.section
        : "Indexed Segment";
    const tokens =
      typeof meta.tokens === "number"
        ? meta.tokens
        : Math.max(80, Math.round(row.content.length / 4));
    const similarity =
      typeof meta.similarity === "number" ? meta.similarity : 0.91;

    const preview: KnowledgeChunkPreview = {
      id: row.id,
      sourceId: row.source_id,
      chunkIndex: row.chunk_index,
      sectionTag,
      text: row.content,
      similarity,
      tokens,
      updatedAt: formatRelativeTime(row.created_at),
    };

    if (!grouped[row.source_id]) grouped[row.source_id] = [];
    grouped[row.source_id].push(preview);
  }
  return grouped;
}

export function mapAgentConfigRowToUi(
  row: AgentConfigRow | null
): AiPersonaConfig {
  if (!row) return EMPTY_AI_PERSONA_CONFIG;

  const rawRules = Array.isArray(row.escalation_rules)
    ? row.escalation_rules
    : [];
  const rules: EscalationRule[] = rawRules.map((r, idx) => {
    const obj = r as Record<string, unknown>;
    return {
      id: typeof obj.id === "string" ? obj.id : `rule-${idx + 1}`,
      name: typeof obj.name === "string" ? obj.name : "Escalation Rule",
      condition: typeof obj.condition === "string" ? obj.condition : "",
      targetChannel:
        typeof obj.targetChannel === "string"
          ? obj.targetChannel
          : row.slack_alert_channel,
      enabled: typeof obj.enabled === "boolean" ? obj.enabled : true,
    };
  });

  return {
    name: row.agent_name,
    roleTitle: row.role_title,
    tone: row.tone,
    model: row.llm_model,
    temperature: Number(row.temperature),
    confidenceThreshold: Number(row.confidence_threshold),
    topK: row.top_k,
    maxTokens: 900,
    requireCitation: row.require_citations,
    strictFallback: row.strict_fallback,
    sourceScopes: row.selected_source_ids ?? [],
    escalateTrigger: row.escalate_on_trigger
      ? "Custom Legal / MSA Redline or Confidence < Threshold"
      : "Explicit Human Request",
    slackAlertChannel: row.slack_alert_channel,
    crmSyncEnabled: row.sync_qualified_leads,
    greetingMessage: row.greeting_message,
    systemPrompt: row.system_prompt,
    escalationRules: rules,
  };
}

export function mapWorkflowRowToUi(row: N8nWorkflowRow): WorkflowItem {
  const triggerType = workflowTriggerToUi(row.trigger_type);
  const rawSteps = Array.isArray(row.steps_pipeline) ? row.steps_pipeline : [];
  const pipelineSteps = rawSteps
    .map((s) => (typeof s === "string" ? s : String((s as Record<string, unknown>)?.name ?? "")))
    .filter(Boolean);

  const iconKey: WorkflowIconKey =
    row.trigger_type === "slack_event"
      ? "slack"
      : row.trigger_type === "cron"
      ? "clock"
      : row.name.toLowerCase().includes("crm")
      ? "crm"
      : "webhook";

  return {
    id: row.id,
    name: row.name,
    description:
      row.description ?? "Automated Kestrel n8n orchestration pipeline.",
    trigger: row.trigger_label,
    triggerType,
    iconKey,
    action: pipelineSteps[pipelineSteps.length - 1] ?? "Sync Workspace State",
    pipelineSteps:
      pipelineSteps.length > 0
        ? pipelineSteps
        : [row.trigger_label, "RAG / Enrichment", "CRM & Slack Action"],
    webhookUrl: row.webhook_url ?? "",
    runsToday: Math.max(0, Math.round(row.run_count / 12)),
    runsLast30d: row.run_count,
    successRatePct: Number(row.success_rate_pct),
    avgDurationMs: row.avg_duration_ms,
    ragLatencyMs: Math.round(row.avg_duration_ms * 0.45),
    lastRunAt: formatRelativeTime(row.last_run_at ?? row.updated_at),
    active: row.is_active,
    n8nJsonConfig: {
      id: row.id,
      name: row.name,
      triggerType: row.trigger_type,
      webhookUrl: row.webhook_url,
      steps: pipelineSteps,
      active: row.is_active,
    },
  };
}

export function mapExecutionLogRowToUi(
  row: N8nExecutionLogRow,
  workflowById: Map<string, N8nWorkflowRow>
): WorkflowExecutionLog {
  const wf = workflowById.get(row.workflow_id);
  const triggerType = wf ? workflowTriggerToUi(wf.trigger_type) : "Webhook";

  return {
    id: row.id,
    workflowId: row.workflow_id,
    workflowName: wf?.name ?? "n8n Workflow",
    triggerSource: row.trigger_source ?? wf?.trigger_label ?? "Webhook POST",
    triggerType,
    durationMs: row.duration_ms,
    status: executionStatusToUi(row.status),
    timestamp: formatRelativeTime(row.executed_at),
    errorMessage: row.error_message ?? undefined,
    payload: {
      request: row.request_payload,
      response: row.response_payload,
    },
  };
}

export function mapSlackRoutingRowToUi(
  row: SlackRoutingRow
): SlackChannelMapping {
  return {
    id: row.id,
    slackChannel: row.slack_channel,
    purpose: row.purpose ?? "Automated escalation routing",
    eventType: row.event_type,
    routingRule: row.routing_rule,
    agentBehavior: row.agent_behavior ?? "Forward thread with RAG summary",
    messages24h: Math.max(0, Math.round(row.messages_forwarded_30d / 18)),
    messagesForwarded30d: row.messages_forwarded_30d,
    active: row.is_active,
  };
}

export function mapTeamMemberRowToUi(
  row: WorkspaceMemberRow,
  activeThreadCountByMemberId: Map<string, number>
): TeamMember {
  const validModules: ModulePermission[] = (row.module_access ?? []).filter(
    (m): m is ModulePermission =>
      [
        "CRM",
        "Knowledge Base",
        "Slack",
        "n8n Workflows",
        "Analytics",
        "Admin & Billing",
      ].includes(m)
  );

  return {
    id: row.id,
    name: row.full_name,
    initials: computeInitials(row.full_name, row.email),
    email: row.email,
    role: teamRoleToUi(row.role),
    department: row.department,
    activeThreads: activeThreadCountByMemberId.get(row.id) ?? 0,
    status: row.status === "active" ? "Active" : "Pending",
    lastActive:
      row.status === "active"
        ? formatRelativeTime(row.last_active_at ?? row.created_at)
        : "Invite sent",
    moduleAccess: validModules.length > 0 ? validModules : ["CRM"],
  };
}

export function formatPlanTierLabel(tier: BillingPlanTier): string {
  switch (tier) {
    case "enterprise_pro":
      return "Enterprise Pro";
    case "growth":
      return "Growth";
    case "starter":
    default:
      return "Starter";
  }
}

export function planTierFromLabel(label: string): BillingPlanTier {
  const lower = label.toLowerCase();
  if (lower.includes("enterprise")) return "enterprise_pro";
  if (lower.includes("growth")) return "growth";
  return "starter";
}

export function billingCycleToUi(cycle: BillingCycle): BillingSummary["billingCycle"] {
  return cycle === "annual" ? "Annual" : "Monthly";
}

export function mapBillingToUi(
  sub: BillingSubscriptionRow | null,
  invoices: BillingInvoiceRow[],
  activeSeatsUsed: number
): BillingSummary {
  if (!sub) return EMPTY_BILLING_SUMMARY;

  const mappedInvoices: InvoiceRecord[] = invoices.map((inv) => ({
    id: inv.invoice_number || inv.id,
    date: inv.billing_date,
    description: inv.description,
    amountUsd: inv.amount_usd,
    status: inv.status === "paid" ? "Paid" : "Pending",
  }));

  return {
    planName: formatPlanTierLabel(sub.plan_tier),
    billingCycle: billingCycleToUi(sub.billing_cycle),
    monthlyPriceUsd: sub.monthly_price_usd,
    renewalDate: sub.renewal_date,
    paymentMethodBrand: sub.card_brand ?? "",
    paymentMethodLast4: sub.card_last4 ?? "",
    paymentMethodExpiry: sub.card_expiry ?? "",
    billingEmail: sub.billing_email ?? "",
    aiQueriesUsed: sub.ai_queries_used,
    aiQueriesLimit: sub.ai_queries_limit,
    knowledgeChunksUsed: sub.vector_chunks_used,
    knowledgeChunksLimit: sub.vector_chunks_limit,
    slackSeatsUsed: sub.slack_seats_used,
    slackSeatsLimit: sub.slack_seats_limit,
    n8nExecutionsUsed: sub.n8n_executions_used,
    n8nExecutionsLimit: sub.n8n_executions_limit,
    seatsUsed: activeSeatsUsed,
    seatsLimit: sub.team_seats_limit,
    invoices: mappedInvoices,
  };
}

export function mapWorkspaceAndSecretsToSettings(
  ws: WorkspaceRow | null,
  secrets: WorkspaceSecretRow | null
): WorkspaceSettings {
  if (!ws) return EMPTY_WORKSPACE_SETTINGS;

  return {
    workspaceId: ws.id,
    workspaceName: ws.name,
    industryVertical: ws.industry,
    slug: ws.slug,
    timezone: ws.timezone,
    defaultCurrency: ws.default_currency,
    businessHours: ws.business_hours,
    aiDefaultTone: ws.default_tone,
    dataRetentionDays: ws.data_retention_days,
    piiRedactionEnabled: ws.pii_redaction_enabled,
    autoCrmSyncEnabled: ws.auto_crm_sync_enabled,
    autoSyncDailyViaN8n: ws.auto_sync_urls_daily,
    require2faForAdmins: ws.require_2fa,
    sessionTimeoutMinutes: ws.session_timeout_minutes,
    llmProvider: secrets ? llmProviderToUi(secrets.llm_provider) : "OpenAI",
    defaultModel:
      secrets?.default_model ?? "GPT-4o-mini (Optimized for RAG)",
    byokOpenAiKey: secrets?.byok_openai_key_last4
      ? `sk-proj-••••••••••••••••••••${secrets.byok_openai_key_last4}`
      : "",
    byokAnthropicKey: secrets?.byok_anthropic_key_last4
      ? `sk-ant-••••••••••••••••••••${secrets.byok_anthropic_key_last4}`
      : "",
    n8nBaseUrl: secrets?.n8n_base_url ?? "",
    n8nIngestionWebhookUrl: secrets?.n8n_ingestion_webhook_url ?? "",
    n8nChatWebhookUrl: secrets?.n8n_chat_webhook_url ?? "",
    n8nResyncWebhookUrl: secrets?.n8n_resync_webhook_url ?? "",
  };
}

export function mapApiKeyRowToUi(row: WorkspaceApiKeyRow): WorkspaceApiKey {
  const maskedKey = `${row.key_prefix}••••••••••••••••`;
  return {
    id: row.id,
    name: row.name,
    prefix: row.key_prefix,
    maskedKey,
    fullKeyMock: maskedKey,
    scope: apiKeyScopeToUi(row.scope),
    createdAt: formatIsoDate(row.created_at),
    lastUsedAt: row.last_used_at
      ? formatRelativeTime(row.last_used_at)
      : "Never used",
  };
}

export function buildWebhookEndpointsFromWorkflows(
  workflows: WorkflowItem[]
): WebhookEndpoint[] {
  const webhookWfs = workflows.filter((w) => w.triggerType === "Webhook");
  if (webhookWfs.length === 0) return [];

  return webhookWfs.map((wf) => ({
    id: `wh-${wf.id}`,
    name: `${wf.name} Webhook`,
    workflowId: wf.id,
    workflowName: wf.name,
    url: wf.webhookUrl,
    method: "POST",
    authHeaderStatus: wf.active ? "HMAC-SHA256 Verified" : "Rotation Pending",
    requests24h: wf.runsToday,
    lastCalledAt: wf.lastRunAt,
    samplePayload: {
      event: "kestrel.workflow.trigger",
      workflowId: wf.id,
      workspaceSynced: true,
    },
    simulatedResponse: {
      status: "ok",
      workflow: wf.name,
      latencyMs: wf.avgDurationMs,
    },
  }));
}

export function buildIntegrationsFromWorkspace(params: {
  slackMappings: SlackChannelMapping[];
  settings: WorkspaceSettings;
  apiKeys: WorkspaceApiKey[];
  workflows: WorkflowItem[];
}): IntegrationItem[] {
  const activeSlackCount = params.slackMappings.filter((m) => m.active).length;
  const activeWorkflowsCount = params.workflows.filter((w) => w.active).length;
  const latestKey = params.apiKeys[0];

  return DEFAULT_INTEGRATION_CATALOG.map((item) => {
    if (item.id === "int-slack") {
      return {
        ...item,
        connected: activeSlackCount > 0,
        accountLabel:
          activeSlackCount > 0
            ? `${activeSlackCount} active channel routes`
            : "Not connected",
        events24h: params.slackMappings.reduce((s, m) => s + m.messages24h, 0),
      };
    }
    if (item.id === "int-n8n") {
      return {
        ...item,
        connected: activeWorkflowsCount > 0 || Boolean(params.settings.n8nBaseUrl),
        accountLabel:
          activeWorkflowsCount > 0
            ? `${activeWorkflowsCount} active workflows`
            : params.settings.n8nBaseUrl
            ? "Endpoint configured"
            : "Not configured",
        endpointUrl: params.settings.n8nBaseUrl,
        events24h: params.workflows.reduce((s, w) => s + w.runsToday, 0),
      };
    }
    if (item.id === "int-webhook") {
      return {
        ...item,
        connected: params.apiKeys.length > 0,
        accountLabel:
          params.apiKeys.length > 0
            ? `${params.apiKeys.length} active API keys`
            : "No API keys created",
        apiKeyMasked: latestKey?.maskedKey ?? "",
      };
    }
    return item;
  });
}

export function buildNotificationsFromLiveTables(params: {
  conversations: ConversationThread[];
  sources: KnowledgeSource[];
  executions: WorkflowExecutionLog[];
  billing: BillingSummary;
}): WorkspaceNotification[] {
  const items: WorkspaceNotification[] = [];

  for (const thr of params.conversations) {
    if (thr.status === "Needs Escalation" || thr.unread) {
      items.push({
        id: `notif-thr-${thr.id}`,
        category: "Slack Escalation",
        title:
          thr.status === "Needs Escalation"
            ? `Escalated: ${thr.contactName} (${thr.company})`
            : `Unread thread: ${thr.contactName}`,
        detail: `${thr.intent} · Confidence ${Math.round(thr.confidence * 100)}%`,
        timestamp: thr.updatedAt,
        href: "/crm/inbox",
        read: false,
      });
    }
  }

  for (const src of params.sources) {
    if (src.status === "Error" || src.status === "Syncing") {
      items.push({
        id: `notif-kb-${src.id}`,
        category: "Knowledge Crawl",
        title: `${src.title} (${src.status})`,
        detail: `${src.type} · ${src.chunks} chunks`,
        timestamp: src.lastSyncedAt,
        href: "/ai/knowledge-base",
        read: src.status !== "Error",
      });
    }
  }

  for (const ex of params.executions.slice(0, 4)) {
    if (ex.status === "Failed" || ex.status === "Warning") {
      items.push({
        id: `notif-wf-${ex.id}`,
        category: "n8n Pipeline",
        title: `${ex.workflowName}: ${ex.status}`,
        detail: ex.errorMessage ?? ex.triggerSource,
        timestamp: ex.timestamp,
        href: "/automation/workflows",
        read: false,
      });
    }
  }

  const queryPct =
    params.billing.aiQueriesLimit > 0
      ? Math.round(
          (params.billing.aiQueriesUsed / params.billing.aiQueriesLimit) * 100
        )
      : 0;
  if (queryPct >= 75) {
    items.push({
      id: "notif-quota-queries",
      category: "Quota Alert",
      title: `AI Query quota at ${queryPct}%`,
      detail: `${params.billing.aiQueriesUsed.toLocaleString()} of ${params.billing.aiQueriesLimit.toLocaleString()} monthly queries used.`,
      timestamp: "Today",
      href: "/admin/billing",
      read: false,
    });
  }

  return items.slice(0, 10);
}

export function buildActivityTimelineFromLiveTables(params: {
  contacts: ContactLead[];
  conversations: ConversationThread[];
  executions: WorkflowExecutionLog[];
}): ActivityFeedItem[] {
  const items: ActivityFeedItem[] = [];

  for (const c of params.contacts.slice(0, 4)) {
    items.push({
      id: `act-c-${c.id}`,
      actor: c.owner,
      actorType: c.owner.includes("AI") ? "ai" : "human",
      action: c.aiAction || `updated ${c.dealStage}`,
      target: `${c.name} · ${c.company}`,
      timestamp: c.lastActivity,
      detail: `Score ${c.leadScore}/100 · $${c.estimatedValue.toLocaleString()}`,
    });
  }

  for (const thr of params.conversations.slice(0, 3)) {
    items.push({
      id: `act-t-${thr.id}`,
      actor: thr.assignedTo,
      actorType: thr.aiPaused ? "human" : "ai",
      action: thr.aiPaused
        ? "took over live conversation"
        : "responded with grounded RAG",
      target: `${thr.contactName} · ${thr.company}`,
      timestamp: thr.updatedAt,
      detail: thr.intent,
    });
  }

  for (const ex of params.executions.slice(0, 3)) {
    items.push({
      id: `act-w-${ex.id}`,
      actor: "n8n Automation",
      actorType: "system",
      action: `${ex.status.toLowerCase()} execution`,
      target: ex.workflowName,
      timestamp: ex.timestamp,
      detail: `${ex.durationMs}ms · ${ex.triggerSource}`,
    });
  }

  return items;
}

export function buildDashboardAnalyticsFromLiveTables(params: {
  range: "7d" | "30d" | "90d";
  channelFilter: "All" | ChannelType;
  conversations: ConversationRow[];
  messages: MessageRow[];
  contacts: ContactLeadRow[];
  deals: DealRow[];
  executions: N8nExecutionLogRow[];
}): {
  summary: KpiSummary;
  series: DailyMetricPoint[];
  channels: ChannelMetric[];
  funnel: FunnelStageMetric[];
} {
  const {
    range,
    channelFilter,
    conversations,
    messages,
    contacts,
    deals,
  } = params;

  const daysBack = range === "7d" ? 7 : range === "90d" ? 90 : 30;
  const bucketCount = range === "7d" ? 7 : range === "90d" ? 13 : 15;
  const stepDays = Math.max(1, Math.floor(daysBack / bucketCount));

  // Return genuine zeroed state when the workspace has no operational records yet
  if (
    conversations.length === 0 &&
    contacts.length === 0 &&
    deals.length === 0 &&
    messages.length === 0
  ) {
    const emptySeries: DailyMetricPoint[] = [];
    for (let i = bucketCount - 1; i >= 0; i -= 1) {
      const end = Date.now() - i * stepDays * 24 * 60 * 60 * 1000;
      const dt = new Date(end);
      emptySeries.push({
        date: dt.toISOString().slice(0, 10),
        label: dt.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        aiQueries: 0,
        leadsCaptured: 0,
        escalations: 0,
        conversions: 0,
        hoursSaved: 0,
        pipelineUsd: 0,
      });
    }

    return {
      summary: EMPTY_KPI_SUMMARY,
      series: emptySeries,
      channels: EMPTY_CHANNEL_METRICS,
      funnel: EMPTY_CONVERSION_FUNNEL,
    };
  }

  const cutoffMs = Date.now() - daysBack * 24 * 60 * 60 * 1000;

  const filteredConvs = conversations.filter((c) => {
    const chOk =
      channelFilter === "All" || channelToUi(c.channel) === channelFilter;
    const ts = Date.parse(c.created_at);
    return chOk && (Number.isNaN(ts) || ts >= cutoffMs);
  });

  const filteredConvIds = new Set(filteredConvs.map((c) => c.id));
  const filteredMsgs = messages.filter((m) =>
    filteredConvIds.has(m.conversation_id)
  );
  const filteredContacts = contacts.filter((c) => {
    const chOk =
      channelFilter === "All" || channelToUi(c.channel) === channelFilter;
    const ts = Date.parse(c.created_at);
    return chOk && (Number.isNaN(ts) || ts >= cutoffMs);
  });

  const aiMessagesCount = filteredMsgs.filter(
    (m) => m.sender_role === "ai_agent"
  ).length;
  const totalConvs = filteredConvs.length;
  const escalations = filteredConvs.filter(
    (c) => c.status === "escalated_slack" || c.status === "pending_handoff"
  ).length;
  const resolvedOrAuto = Math.max(0, totalConvs - escalations);
  const resolutionRatePct =
    totalConvs > 0
      ? Number(((resolvedOrAuto / totalConvs) * 100).toFixed(1))
      : 0;
  const escalationRatePct =
    totalConvs > 0 ? Number(((escalations / totalConvs) * 100).toFixed(1)) : 0;
  const leadsCaptured = filteredContacts.length;
  const closedWonDeals = deals.filter((d) => d.stage === "closed_won");
  const pipelineInfluencedUsd = deals.reduce(
    (sum, d) => sum + Number(d.value ?? 0),
    0
  );
  const conversionBase = Math.max(totalConvs, leadsCaptured);
  const conversionRatePct =
    conversionBase > 0
      ? Number(((closedWonDeals.length / conversionBase) * 100).toFixed(1))
      : 0;

  const hoursSaved =
    aiMessagesCount > 0 || totalConvs > 0
      ? Math.round((aiMessagesCount * 8 + totalConvs * 14) / 60)
      : 0;
  const valueSavedUsd = hoursSaved * 78;

  const series: DailyMetricPoint[] = [];

  for (let i = bucketCount - 1; i >= 0; i -= 1) {
    const end = Date.now() - i * stepDays * 24 * 60 * 60 * 1000;
    const start = end - stepDays * 24 * 60 * 60 * 1000;
    const dt = new Date(end);
    const label = dt.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });

    const bucketConvs = filteredConvs.filter((c) => {
      const t = Date.parse(c.last_message_at || c.created_at);
      return t >= start && t <= end;
    });
    const bucketConvIds = new Set(bucketConvs.map((c) => c.id));
    const bucketAiMsgs = filteredMsgs.filter(
      (m) => m.sender_role === "ai_agent" && bucketConvIds.has(m.conversation_id)
    ).length;
    const bucketLeads = filteredContacts.filter((c) => {
      const t = Date.parse(c.created_at);
      return t >= start && t <= end;
    });
    const bucketEsc = bucketConvs.filter(
      (c) => c.status === "escalated_slack"
    ).length;

    series.push({
      date: dt.toISOString().slice(0, 10),
      label,
      aiQueries: bucketAiMsgs,
      leadsCaptured: bucketLeads.length,
      escalations: bucketEsc,
      conversions: bucketLeads.filter((l) => l.deal_stage === "closed_won")
        .length,
      hoursSaved: Math.round((bucketAiMsgs * 8 + bucketConvs.length * 14) / 60),
      pipelineUsd: bucketLeads.reduce(
        (sum, l) => sum + Number(l.estimated_value ?? 0),
        0
      ),
    });
  }

  const allChannels: ChannelType[] = [
    "Web Chat",
    "Slack Connect",
    "Docs & Help",
    "Email",
  ];

  const channels: ChannelMetric[] = allChannels.map((chLabel, idx) => {
    const chConvs = conversations.filter((c) => channelToUi(c.channel) === chLabel);
    const chConvIds = new Set(chConvs.map((c) => c.id));
    const chLeads = contacts.filter((c) => channelToUi(c.channel) === chLabel);
    const chEsc = chConvs.filter((c) => c.status === "escalated_slack").length;
    const queries = messages.filter(
      (m) => m.sender_role === "ai_agent" && chConvIds.has(m.conversation_id)
    ).length;
    const resPct =
      chConvs.length > 0
        ? Number(
            (((chConvs.length - chEsc) / chConvs.length) * 100).toFixed(1)
          )
        : 0;
    const convPct =
      chConvs.length > 0
        ? Number(((chLeads.length / chConvs.length) * 100).toFixed(1))
        : 0;

    return {
      id: `ch-live-${idx}`,
      channel: chLabel,
      segment:
        chLabel === "Slack Connect"
          ? "Shared enterprise deals"
          : chLabel === "Web Chat"
          ? "Inbound pricing & product"
          : chLabel === "Docs & Help"
          ? "Technical API & security"
          : "Automated outbound & support",
      queries,
      leadsCaptured: chLeads.length,
      conversionRatePct: Math.min(100, convPct),
      aiResolutionPct: resPct,
      avgResponseSec: 0,
      escalations: chEsc,
      status:
        chConvs.length === 0 || resPct >= 82
          ? "Optimal"
          : resPct >= 68
          ? "Monitoring"
          : "Needs Tuning",
    };
  });

  const stageCounts = {
    total: Math.max(totalConvs, contacts.length),
    qualified: contacts.filter((c) =>
      ["qualified", "proposal_sent", "negotiation", "closed_won"].includes(
        c.deal_stage
      )
    ).length,
    proposal: deals.filter((d) =>
      ["proposal_sent", "negotiation", "closed_won"].includes(d.stage)
    ).length,
    negotiation: deals.filter((d) =>
      ["negotiation", "closed_won"].includes(d.stage)
    ).length,
    won: deals.filter((d) => d.stage === "closed_won").length,
  };

  const pct = (num: number, denom: number) =>
    denom > 0 ? Math.round((num / denom) * 100) : 0;

  const funnel: FunnelStageMetric[] = [
    {
      id: "fn-1",
      stage: "Inbound AI Conversations",
      count: stageCounts.total,
      conversionFromPrevPct: stageCounts.total > 0 ? 100 : 0,
      shareOfTotalPct: stageCounts.total > 0 ? 100 : 0,
    },
    {
      id: "fn-2",
      stage: "Qualified Leads",
      count: stageCounts.qualified,
      conversionFromPrevPct: pct(stageCounts.qualified, stageCounts.total),
      shareOfTotalPct: pct(stageCounts.qualified, stageCounts.total),
    },
    {
      id: "fn-3",
      stage: "Proposals Sent",
      count: stageCounts.proposal,
      conversionFromPrevPct: pct(stageCounts.proposal, stageCounts.qualified),
      shareOfTotalPct: pct(stageCounts.proposal, stageCounts.total),
    },
    {
      id: "fn-4",
      stage: "Active Negotiations",
      count: stageCounts.negotiation,
      conversionFromPrevPct: pct(stageCounts.negotiation, stageCounts.proposal),
      shareOfTotalPct: pct(stageCounts.negotiation, stageCounts.total),
    },
    {
      id: "fn-5",
      stage: "Closed Won Deals",
      count: stageCounts.won,
      conversionFromPrevPct: pct(stageCounts.won, stageCounts.negotiation),
      shareOfTotalPct: pct(stageCounts.won, stageCounts.total),
    },
  ];

  return {
    summary: {
      totalConversations: totalConvs,
      conversationsDeltaPct: 0,
      aiQueries30d: aiMessagesCount,
      aiQueriesDeltaPct: 0,
      leadsCaptured30d: leadsCaptured,
      leadsDeltaPct: 0,
      conversionRatePct: Math.min(100, conversionRatePct),
      conversionDeltaPct: 0,
      escalationRatePct,
      escalationCount: escalations,
      escalationDeltaPct: 0,
      hoursSaved30d: hoursSaved,
      valueSavedUsd,
      pipelineInfluencedUsd,
      avgFirstResponseSec: 0,
      resolutionRatePct,
    },
    series,
    channels,
    funnel,
  };
}
