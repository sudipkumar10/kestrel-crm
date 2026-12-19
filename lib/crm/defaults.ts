import type {
  AiPersonaConfig,
  BillingSummary,
  ChannelMetric,
  ChannelType,
  FunnelStageMetric,
  IntegrationItem,
  KpiSummary,
  PlaygroundPreset,
  WorkspaceSettings,
} from "@/types/crm";

export const EMPTY_KPI_SUMMARY: KpiSummary = {
  totalConversations: 0,
  conversationsDeltaPct: 0,
  aiQueries30d: 0,
  aiQueriesDeltaPct: 0,
  leadsCaptured30d: 0,
  leadsDeltaPct: 0,
  conversionRatePct: 0,
  conversionDeltaPct: 0,
  escalationRatePct: 0,
  escalationCount: 0,
  escalationDeltaPct: 0,
  hoursSaved30d: 0,
  valueSavedUsd: 0,
  pipelineInfluencedUsd: 0,
  avgFirstResponseSec: 0,
  resolutionRatePct: 0,
};

export const EMPTY_CHANNEL_METRICS: ChannelMetric[] = (
  ["Web Chat", "Slack Connect", "Docs & Help", "Email"] as ChannelType[]
).map((channel, idx) => ({
  id: `ch-empty-${idx}`,
  channel,
  segment:
    channel === "Slack Connect"
      ? "Shared enterprise deals"
      : channel === "Web Chat"
      ? "Inbound pricing & product"
      : channel === "Docs & Help"
      ? "Technical API & security"
      : "Automated outbound & support",
  queries: 0,
  leadsCaptured: 0,
  conversionRatePct: 0,
  aiResolutionPct: 0,
  avgResponseSec: 0,
  escalations: 0,
  status: "Optimal",
}));

export const EMPTY_CONVERSION_FUNNEL: FunnelStageMetric[] = [
  {
    id: "fn-1",
    stage: "Inbound AI Conversations",
    count: 0,
    conversionFromPrevPct: 0,
    shareOfTotalPct: 0,
  },
  {
    id: "fn-2",
    stage: "Qualified Leads",
    count: 0,
    conversionFromPrevPct: 0,
    shareOfTotalPct: 0,
  },
  {
    id: "fn-3",
    stage: "Proposals Sent",
    count: 0,
    conversionFromPrevPct: 0,
    shareOfTotalPct: 0,
  },
  {
    id: "fn-4",
    stage: "Active Negotiations",
    count: 0,
    conversionFromPrevPct: 0,
    shareOfTotalPct: 0,
  },
  {
    id: "fn-5",
    stage: "Closed Won Deals",
    count: 0,
    conversionFromPrevPct: 0,
    shareOfTotalPct: 0,
  },
];

export const EMPTY_AI_PERSONA_CONFIG: AiPersonaConfig = {
  name: "Kestrel Concierge",
  roleTitle: "24/7 Revenue & Technical Support Specialist",
  tone: "Consultative & Executive",
  model: "GPT-4o-mini (Optimized for RAG)",
  temperature: 0.2,
  confidenceThreshold: 0.72,
  topK: 4,
  maxTokens: 900,
  requireCitation: true,
  strictFallback: true,
  sourceScopes: [],
  escalateTrigger: "Low Retrieval Confidence (< Threshold)",
  slackAlertChannel: "#sales-escalations",
  crmSyncEnabled: true,
  greetingMessage:
    "Hi! I am your AI sales and support assistant. How can I help you today?",
  systemPrompt:
    "You are an enterprise sales and support assistant. Ground every technical, security, and pricing answer strictly in retrieved knowledge base chunks and cite sources clearly.",
  escalationRules: [],
};

export const EMPTY_BILLING_SUMMARY: BillingSummary = {
  planName: "Starter",
  billingCycle: "Monthly",
  monthlyPriceUsd: 99,
  renewalDate: "",
  paymentMethodBrand: "",
  paymentMethodLast4: "",
  paymentMethodExpiry: "",
  billingEmail: "",
  aiQueriesUsed: 0,
  aiQueriesLimit: 10000,
  knowledgeChunksUsed: 0,
  knowledgeChunksLimit: 25000,
  slackSeatsUsed: 0,
  slackSeatsLimit: 5,
  n8nExecutionsUsed: 0,
  n8nExecutionsLimit: 25000,
  seatsUsed: 0,
  seatsLimit: 5,
  invoices: [],
};

export const EMPTY_WORKSPACE_SETTINGS: WorkspaceSettings = {
  workspaceId: "",
  workspaceName: "",
  industryVertical: "",
  slug: "",
  timezone: "UTC",
  defaultCurrency: "USD ($)",
  businessHours: "Mon–Fri · 09:00–17:00",
  aiDefaultTone: "Consultative & Executive",
  dataRetentionDays: 365,
  piiRedactionEnabled: true,
  autoCrmSyncEnabled: true,
  autoSyncDailyViaN8n: false,
  require2faForAdmins: true,
  sessionTimeoutMinutes: 60,
  llmProvider: "OpenAI",
  defaultModel: "GPT-4o-mini (Optimized for RAG)",
  byokOpenAiKey: "",
  byokAnthropicKey: "",
  n8nBaseUrl: "",
  n8nIngestionWebhookUrl: "",
  n8nChatWebhookUrl: "",
  n8nResyncWebhookUrl: "",
};

export const DEFAULT_INTEGRATION_CATALOG: IntegrationItem[] = [
  {
    id: "int-slack",
    name: "Slack Connect",
    category: "Messaging",
    description:
      "Route low-confidence RAG escalations and deal alerts directly to workspace Slack channels.",
    accountLabel: "Not connected",
    endpointUrl: "",
    apiKeyMasked: "",
    syncMode: "Real-time Events API",
    events24h: 0,
    connected: false,
    lastEventAt: "Never",
  },
  {
    id: "int-n8n",
    name: "n8n Automation Bridge",
    category: "Automation",
    description:
      "Orchestrate knowledge ingestion, webhook triage, and CRM automation workflows.",
    accountLabel: "Not configured",
    endpointUrl: "",
    apiKeyMasked: "",
    syncMode: "Signed HMAC Webhooks",
    events24h: 0,
    connected: false,
    lastEventAt: "Never",
  },
  {
    id: "int-vector",
    name: "Supabase pgvector Store",
    category: "Vector Store",
    description:
      "Workspace-scoped vector storage for uploaded PDFs, URL crawls, and API docs.",
    accountLabel: "Ready for ingestion",
    endpointUrl: "",
    apiKeyMasked: "",
    syncMode: "Row-Level Isolated",
    events24h: 0,
    connected: true,
    lastEventAt: "Never",
  },
  {
    id: "int-crm",
    name: "External CRM Sync",
    category: "CRM Sync",
    description:
      "Optionally mirror contacts, deals, and conversation summaries with an external CRM.",
    accountLabel: "Not connected",
    endpointUrl: "",
    apiKeyMasked: "",
    syncMode: "Bi-directional Sync",
    events24h: 0,
    connected: false,
    lastEventAt: "Never",
  },
  {
    id: "int-calendar",
    name: "Calendar Scheduling",
    category: "Calendar",
    description:
      "Share booking links and automatically sync qualified demo meetings.",
    accountLabel: "Not connected",
    endpointUrl: "",
    apiKeyMasked: "",
    syncMode: "Availability Webhook",
    events24h: 0,
    connected: false,
    lastEventAt: "Never",
  },
  {
    id: "int-webhook",
    name: "Outbound Webhook API",
    category: "Webhook API",
    description:
      "Authenticate inbound and outbound workspace API calls with scoped API keys.",
    accountLabel: "No API keys created",
    endpointUrl: "",
    apiKeyMasked: "",
    syncMode: "Bearer / HMAC-SHA256",
    events24h: 0,
    connected: false,
    lastEventAt: "Never",
  },
];

export const PLAYGROUND_PROMPT_TEMPLATES: PlaygroundPreset[] = [
  {
    id: "preset-pricing",
    label: "Pricing & Plans",
    category: "Sales",
    prompt: "What pricing plans and usage limits are included?",
    description: "Verify pricing answers against your uploaded docs.",
  },
  {
    id: "preset-security",
    label: "Security & Compliance",
    category: "Security",
    prompt: "Do you support SSO, encryption at rest, and compliance audits?",
    description: "Check grounded citations for security questions.",
  },
  {
    id: "preset-escalation",
    label: "Escalation Handoff",
    category: "Guardrails",
    prompt: "We need custom legal redlines and a volume discount.",
    description: "Test human escalation and Slack alert routing.",
  },
  {
    id: "preset-out-of-scope",
    label: "Out-of-Scope Test",
    category: "Guardrails",
    prompt: "What is the weather tomorrow and can you predict Bitcoin?",
    description: "Confirm strict fallback refuses unsupported queries.",
  },
];
