export type ThemeMode = "light" | "dark";

export type DealStage =
  | "New Lead"
  | "Qualified"
  | "Proposal Sent"
  | "Negotiation"
  | "Closed Won";

export type AiLeadStatus =
  | "AI Qualifying"
  | "AI Nurture"
  | "Escalated to Human"
  | "Booked Meeting"
  | "Resolved";

export type LeadHandoffStatus =
  | "Qualified"
  | "In Progress"
  | "Escalated"
  | "Auto-Resolved";

export type ChannelType =
  | "Web Chat"
  | "Email"
  | "Slack Connect"
  | "Docs & Help"
  | "WhatsApp";

export type KnowledgeSourceType =
  | "Website"
  | "PDF Document"
  | "Notion"
  | "REST API";

export type KnowledgeSyncStatus =
  | "Indexed"
  | "Syncing"
  | "Auto-synced"
  | "Error";

export type TaskPriority = "Urgent" | "High" | "Medium" | "Low";
export type TaskStatus = "Open" | "In Progress" | "Completed";

export interface KpiSummary {
  totalConversations: number;
  conversationsDeltaPct: number;
  aiQueries30d: number;
  aiQueriesDeltaPct: number;
  leadsCaptured30d: number;
  leadsDeltaPct: number;
  conversionRatePct: number;
  conversionDeltaPct: number;
  escalationRatePct: number;
  escalationCount: number;
  escalationDeltaPct: number;
  hoursSaved30d: number;
  valueSavedUsd: number;
  pipelineInfluencedUsd: number;
  avgFirstResponseSec: number;
  resolutionRatePct: number;
}

export interface DailyMetricPoint {
  date: string;
  label: string;
  aiQueries: number;
  leadsCaptured: number;
  escalations: number;
  conversions: number;
  hoursSaved: number;
  pipelineUsd: number;
}

export interface ChannelMetric {
  id: string;
  channel: ChannelType;
  segment: string;
  queries: number;
  leadsCaptured: number;
  conversionRatePct: number;
  aiResolutionPct: number;
  avgResponseSec: number;
  escalations: number;
  status: "Optimal" | "Monitoring" | "Needs Tuning";
}

export interface FunnelStageMetric {
  id: string;
  stage: string;
  count: number;
  conversionFromPrevPct: number;
  shareOfTotalPct: number;
}

export interface ContactNote {
  id: string;
  author: string;
  timestamp: string;
  body: string;
}

export interface ContactLead {
  id: string;
  name: string;
  initials: string;
  title: string;
  company: string;
  niche: string;
  email: string;
  phone: string;
  leadScore: number;
  dealStage: DealStage;
  estimatedValue: number;
  owner: string;
  aiStatus: AiLeadStatus;
  handoffStatus: LeadHandoffStatus;
  aiAction: string;
  slackChannel: string;
  aiSummary: string;
  channel: ChannelType;
  lastActivity: string;
  createdAt: string;
  notes: ContactNote[];
}

export interface DealItem {
  id: string;
  title: string;
  company: string;
  niche: string;
  contactName: string;
  contactEmail: string;
  stage: DealStage;
  value: number;
  probability: number;
  owner: string;
  closeDate: string;
  aiAssisted: boolean;
  lastTouch: string;
  notes: string;
}

export interface RagCitation {
  sourceId: string;
  title: string;
  sourceType: KnowledgeSourceType;
  excerpt: string;
  relevance: number;
}

export interface ConversationEventBanner {
  type: "lead_captured" | "escalated_slack" | "ai_paused" | "ai_resumed";
  title: string;
  detail: string;
}

export interface ConversationMessage {
  id: string;
  sender: "user" | "ai" | "human";
  senderName: string;
  timestamp: string;
  body: string;
  confidence?: number;
  citations?: RagCitation[];
  eventBanner?: ConversationEventBanner;
  attachmentLabel?: string;
}

export type InboxBucket =
  | "AI Handled"
  | "Pending Hand-off"
  | "Escalated to Slack";

export interface ConversationThread {
  id: string;
  contactId: string;
  contactName: string;
  contactInitials: string;
  company: string;
  contactTitle: string;
  contactEmail: string;
  channel: ChannelType;
  status: "AI Active" | "Needs Escalation" | "Human Assigned" | "Resolved";
  inboxBucket: InboxBucket;
  intent: string;
  confidence: number;
  leadScore: number;
  estimatedValue: number;
  pipelineStage: DealStage;
  crmSynced: boolean;
  assignedTo: string;
  slackChannel: string;
  workflowName: string;
  escalationTrigger: string;
  aiPaused: boolean;
  updatedAt: string;
  unread: boolean;
  messages: ConversationMessage[];
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  dueBucket: "Today" | "Overdue" | "Upcoming";
  priority: TaskPriority;
  status: TaskStatus;
  assignee: string;
  relatedCompany: string;
  relatedContact: string;
  relatedDeal?: string;
  type: "Follow-up" | "Escalation Review" | "Proposal" | "Onboarding";
  aiGenerated: boolean;
}

export interface ActivityFeedItem {
  id: string;
  actor: string;
  actorType: "ai" | "human" | "system";
  action: string;
  target: string;
  timestamp: string;
  detail: string;
}

export interface KnowledgeSource {
  id: string;
  title: string;
  type: KnowledgeSourceType;
  urlOrPath: string;
  chunks: number;
  status: KnowledgeSyncStatus;
  lastSyncedAt: string;
  sizeLabel: string;
  syncFrequency: "Hourly" | "Daily" | "Manual";
  crawlSubpages?: boolean;
}

export interface KnowledgeChunkPreview {
  id: string;
  sourceId: string;
  chunkIndex: number;
  sectionTag: string;
  text: string;
  similarity: number;
  tokens: number;
  updatedAt: string;
}

export interface PlaygroundPreset {
  id: string;
  label: string;
  category: string;
  prompt: string;
  description: string;
}

export interface EscalationRule {
  id: string;
  name: string;
  condition: string;
  targetChannel: string;
  enabled: boolean;
}

export interface AiPersonaConfig {
  name: string;
  roleTitle: string;
  tone: "Consultative & Executive" | "Direct & Technical" | "Warm & Conversational";
  model: string;
  temperature: number;
  confidenceThreshold: number;
  topK: number;
  maxTokens: number;
  requireCitation: boolean;
  strictFallback: boolean;
  sourceScopes: string[];
  escalateTrigger: string;
  slackAlertChannel: string;
  crmSyncEnabled: boolean;
  greetingMessage: string;
  systemPrompt: string;
  escalationRules: EscalationRule[];
}

export type WorkflowTriggerType = "Webhook" | "Slack Event" | "Cron / Scheduled";
export type WorkflowExecutionStatus = "Success" | "Warning" | "Failed";
export type WorkflowIconKey =
  | "webhook"
  | "slack"
  | "crm"
  | "clock"
  | "sparkles"
  | "shield";

export interface WorkflowItem {
  id: string;
  name: string;
  description: string;
  trigger: string;
  triggerType: WorkflowTriggerType;
  iconKey: WorkflowIconKey;
  action: string;
  pipelineSteps: string[];
  webhookUrl: string;
  runsToday: number;
  runsLast30d: number;
  successRatePct: number;
  avgDurationMs: number;
  ragLatencyMs: number;
  lastRunAt: string;
  active: boolean;
  n8nJsonConfig: Record<string, unknown>;
}

export interface WorkflowExecutionLog {
  id: string;
  workflowId: string;
  workflowName: string;
  triggerSource: string;
  triggerType: WorkflowTriggerType;
  durationMs: number;
  status: WorkflowExecutionStatus;
  timestamp: string;
  errorMessage?: string;
  payload: Record<string, unknown>;
}

export interface WebhookEndpoint {
  id: string;
  name: string;
  workflowId: string;
  workflowName: string;
  url: string;
  method: "POST";
  authHeaderStatus:
    | "HMAC-SHA256 Verified"
    | "Bearer Token Active"
    | "Rotation Pending";
  requests24h: number;
  lastCalledAt: string;
  samplePayload: Record<string, unknown>;
  simulatedResponse: Record<string, unknown>;
}

export interface SlackChannelMapping {
  id: string;
  slackChannel: string;
  purpose: string;
  eventType: string;
  routingRule: string;
  agentBehavior: string;
  messages24h: number;
  messagesForwarded30d: number;
  active: boolean;
}

export interface IntegrationItem {
  id: string;
  name: string;
  category:
    | "Messaging"
    | "CRM Sync"
    | "Automation"
    | "Calendar"
    | "Vector Store"
    | "Webhook API";
  description: string;
  accountLabel: string;
  endpointUrl: string;
  apiKeyMasked: string;
  syncMode: string;
  events24h: number;
  connected: boolean;
  lastEventAt: string;
}

export type ThemePreference = "light" | "dark" | "system";

export type TeamRole =
  | "Super Admin"
  | "Team Admin"
  | "Sales Manager"
  | "AI Engineer"
  | "Support Agent";

export type ModulePermission =
  | "CRM"
  | "Knowledge Base"
  | "Slack"
  | "n8n Workflows"
  | "Analytics"
  | "Admin & Billing";

export interface TeamMember {
  id: string;
  name: string;
  initials: string;
  email: string;
  role: TeamRole;
  department: string;
  activeThreads: number;
  status: "Active" | "Pending";
  lastActive: string;
  moduleAccess: ModulePermission[];
}

export interface InvoiceRecord {
  id: string;
  date: string;
  description: string;
  amountUsd: number;
  status: "Paid" | "Pending";
}

export interface BillingSummary {
  planName: string;
  billingCycle: "Monthly" | "Annual";
  monthlyPriceUsd: number;
  renewalDate: string;
  paymentMethodBrand: string;
  paymentMethodLast4: string;
  paymentMethodExpiry: string;
  billingEmail: string;
  aiQueriesUsed: number;
  aiQueriesLimit: number;
  knowledgeChunksUsed: number;
  knowledgeChunksLimit: number;
  slackSeatsUsed: number;
  slackSeatsLimit: number;
  n8nExecutionsUsed: number;
  n8nExecutionsLimit: number;
  seatsUsed: number;
  seatsLimit: number;
  invoices: InvoiceRecord[];
}

export interface WorkspaceApiKey {
  id: string;
  name: string;
  prefix: string;
  maskedKey: string;
  fullKeyMock: string;
  scope: "Read / Write" | "Read Only" | "Webhook Ingestion";
  createdAt: string;
  lastUsedAt: string;
}

export interface WorkspaceNotification {
  id: string;
  category: "Slack Escalation" | "Knowledge Crawl" | "Quota Alert" | "n8n Pipeline";
  title: string;
  detail: string;
  timestamp: string;
  href: string;
  read: boolean;
}

export interface WorkspaceSettings {
  workspaceId: string;
  workspaceName: string;
  industryVertical: string;
  slug: string;
  timezone: string;
  defaultCurrency: string;
  businessHours: string;
  aiDefaultTone:
    | "Consultative & Executive"
    | "Direct & Technical"
    | "Warm & Conversational";
  dataRetentionDays: number;
  piiRedactionEnabled: boolean;
  autoCrmSyncEnabled: boolean;
  autoSyncDailyViaN8n: boolean;
  require2faForAdmins: boolean;
  sessionTimeoutMinutes: number;
  llmProvider: "OpenAI" | "Anthropic" | "Google Gemini";
  defaultModel: string;
  byokOpenAiKey: string;
  byokAnthropicKey: string;
  n8nBaseUrl: string;
  n8nIngestionWebhookUrl: string;
  n8nChatWebhookUrl: string;
  n8nResyncWebhookUrl: string;
}

export interface WorkspaceOption {
  id: string;
  name: string;
  region: string;
  plan: string;
}
