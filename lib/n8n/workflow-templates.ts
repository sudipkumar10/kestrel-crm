export interface N8nWorkflowBlueprintSummary {
  id: string;
  name: string;
  triggerType: "webhook" | "cron" | "slack_event";
  webhookPath: string;
  description: string;
  dynamicConfigQueries: string[];
  nodesSummary: string[];
}

export const N8N_DYNAMIC_WORKFLOW_BLUEPRINTS: N8nWorkflowBlueprintSummary[] = [
  {
    id: "bp-rag-ingest",
    name: "Kestrel · Knowledge RAG Ingestion & pgvector Callback",
    triggerType: "webhook",
    webhookPath: "/webhook/kestrel-ingest",
    description:
      "Receives signed ingestion jobs from Next.js /api/n8n/ingest, fetches workspace LLM/embedding settings from Supabase, crawls & chunks content, and posts indexed chunks back to /api/n8n/callbacks/ingest.",
    dynamicConfigQueries: [
      "GET /rest/v1/workspaces?id=eq.{{ $json.workspace_id }}&select=pii_redaction_enabled,auto_sync_urls_daily",
      "GET /rest/v1/workspace_secrets?workspace_id=eq.{{ $json.workspace_id }}&select=llm_provider,default_model",
    ],
    nodesSummary: [
      "Webhook (POST /kestrel-ingest)",
      "Verify X-Kestrel-Signature",
      "Supabase: Fetch Workspace Settings",
      "HTTP Crawl / Parse & Split (512 tok)",
      "Generate Embeddings",
      "POST /api/n8n/callbacks/ingest",
    ],
  },
  {
    id: "bp-concierge-chat",
    name: "Kestrel · 24/7 AI Concierge Chat & Dynamic Slack Escalation",
    triggerType: "webhook",
    webhookPath: "/webhook/kestrel-playground",
    description:
      "Loads agent_configs (prompt, temperature, top_k, confidence_threshold, source_scopes) and slack_routings dynamically from Supabase per workspace_id, runs match_document_chunks RPC, and routes low-confidence or legal turns to Slack.",
    dynamicConfigQueries: [
      "GET /rest/v1/agent_configs?workspace_id=eq.{{ $json.workspace_id }}&limit=1",
      "POST /rest/v1/rpc/match_document_chunks",
      "GET /rest/v1/slack_routings?workspace_id=eq.{{ $json.workspace_id }}&is_active=eq.true",
    ],
    nodesSummary: [
      "Webhook (POST /kestrel-playground)",
      "Supabase: Load agent_configs by workspace_id",
      "Supabase RPC: match_document_chunks",
      "LLM Completion (Dynamic Model & Prompt)",
      "IF confidence < agent_configs.confidence_threshold",
      "Lookup slack_routings & Post Block Kit",
    ],
  },
  {
    id: "bp-scheduled-resync",
    name: "Kestrel · Scheduled Daily Knowledge Re-Sync",
    triggerType: "cron",
    webhookPath: "/webhook/kestrel-resync",
    description:
      "Runs nightly at 02:00 UTC or on-demand via /api/n8n/resync. Queries workspaces with auto_sync_urls_daily=true, fetches due knowledge_sources, re-embeds stale URLs, and updates Supabase via callback.",
    dynamicConfigQueries: [
      "GET /rest/v1/workspaces?auto_sync_urls_daily=eq.true&select=id,slug",
      "GET /rest/v1/knowledge_sources?workspace_id=eq.{{ $json.workspace_id }}&auto_sync=eq.true",
    ],
    nodesSummary: [
      "Schedule Trigger (02:00 UTC) / Webhook",
      "Supabase: Query Active Workspaces",
      "Supabase: Fetch Auto-Sync Sources",
      "Split in Batches",
      "Crawl & Re-embed Chunks",
      "POST /api/n8n/callbacks/ingest",
    ],
  },
  {
    id: "bp-slack-crm-sync",
    name: "Kestrel · Dynamic Slack Escalation & CRM Lead Sync",
    triggerType: "slack_event",
    webhookPath: "/webhook/kestrel-slack-crm",
    description:
      "Routes high-intent leads and legal/MSA escalations using workspace-specific slack_routings rules without hardcoding Slack channel IDs inside n8n.",
    dynamicConfigQueries: [
      "GET /rest/v1/slack_routings?workspace_id=eq.{{ $json.workspace_id }}&is_active=eq.true",
      "PATCH /rest/v1/contacts_leads?id=eq.{{ $json.contact_id }}",
    ],
    nodesSummary: [
      "Webhook / Slack Event Trigger",
      "Supabase: Load slack_routings by workspace_id",
      "Match Routing Rule & Target Channel",
      "Slack: Post Block Kit Alert",
      "Supabase: Update Contact Score & Create Task",
    ],
  },
];
