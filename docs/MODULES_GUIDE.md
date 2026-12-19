# Kestrel CRM — Modules User & Architecture Guide

A practical, step-by-step guide covering every module in the Kestrel CRM sidebar in exact order—how each screen works, how to operate it starting from a completely empty workspace, how it connects to the rest of the app, and what happens under the hood across Next.js App Router, Supabase (Postgres + pgvector + RLS + Realtime), n8n, Slack, and Brevo.

---

## Architecture & Data Flow

```text
Browser (Next.js App Router · React · TanStack Query · Zustand UI state)
   │
   ├── Server Actions (app/actions/*)
   │      ├── workspace.ts   → onboarding (admin client), workspace settings, API keys
   │      ├── crm-admin.ts   → team invites (Brevo), member role updates, billing plan/card
   │      └── n8n.ts         → deployPersonaToSlackAction (sync agent_configs + n8n push)
   │
   ├── Route Handlers (app/api/n8n/*)
   │      ├── POST /api/n8n/ingest            → dispatch URL/file/Notion/API ingest
   │      ├── POST /api/n8n/resync            → re-index existing knowledge source
   │      ├── POST /api/n8n/playground        → live RAG query via n8n or local fallback
   │      ├── POST /api/n8n/test-webhook      → test workflow webhook & log run
   │      └── POST /api/n8n/callbacks/ingest  → signed async callback from n8n (pgvector)
   │
   └── Supabase (Postgres + RLS + pgvector + Realtime)
          ├── 17 tenant-isolated tables scoped by workspace_id
          ├── match_document_chunks() HNSW cosine similarity RPC
          └── Realtime channels:
                 ├── kestrel-inbox-${workspaceId}     (messages, conversations)
                 └── kestrel-knowledge-${workspaceId} (knowledge_sources, n8n_execution_logs)

External Services
   ├── n8n Cloud / Self-hosted  ← HMAC-SHA256 signed POST webhooks (X-Kestrel-Signature)
   ├── Slack Connect            ← routed via n8n workflows & slack_routings matrix
   └── Brevo v3 REST / SMTP     ← workspace invites & welcome emails (lib/email/resend.ts)
                                  + Supabase Auth emails via smtp-relay.brevo.com:587
```

**State boundary:**
- **Zustand** (`stores/ui-store.ts`) holds client-only UI state (theme preference, collapsed sidebar, date range filter, active modals/drawers, selected thread/filters).
- **TanStack Query** (`hooks/use-crm-data.ts`, `hooks/use-crm-mutations.ts`) manages live server state, caching, optimistic updates, and invalidations scoped by `workspaceId`.
- **Supabase RLS** enforces tenant isolation and role checks at the database layer on every table.

---

## Recommended Empty-Workspace Setup Order

New workspaces start **completely empty** (only the workspace record, your `super_admin` membership row, default `agent_configs`, and `billing_subscriptions` row are created during onboarding). Follow this order for a clean end-to-end setup:

1. **Sign up & Onboarding** (`/signup` → `/onboarding`): Create your workspace (inserts `workspaces`, `workspace_members`, `agent_configs`, `billing_subscriptions`, and sends a welcome email via Brevo if configured).
2. **Settings** (`/admin/settings`): Confirm workspace profile, timezone, and currency; configure LLM provider/BYOK keys; add your n8n Base URL and webhook URLs; generate API keys if integrating externally.
3. **Knowledge Base** (`/ai/knowledge-base`): Add your first docs URL, file metadata, Notion source, or API feed so the AI agent has real indexed chunks to ground answers.
4. **AI Agent Persona** (`/ai/persona`): Set agent name, tone, model, system prompt, retrieval `topK`, confidence threshold, source scope, and Slack escalation rules; click **Save Changes** and **Deploy to Slack**.
5. **Test Playground** (`/ai/playground`): Run scenario presets and custom questions to verify retrieved chunks, confidence scores, citations, and fallback behavior before going live.
6. **n8n Workflows** (`/automation/workflows`): Register or import workflow blueprints (see `docs/n8n-workflows-blueprint.json`), verify webhook URLs, and test via **Send Test POST**.
7. **Slack & Integrations** (`/automation/integrations`): Add Slack channel routing rules (e.g., `#sales-escalations`, `#support-triage`) and run **Test Connection**.
8. **Contacts & Leads** (`/crm/contacts`): Add or capture your first leads manually (or via n8n/API).
9. **Deals Pipeline** (`/crm/deals`): Create deals and drag them across stages to populate weighted pipeline forecasts.
10. **Conversations Inbox** (`/crm/inbox`): Work live AI/human threads, inspect citations, pause/resume the AI, and trigger Slack escalations.
11. **Tasks & Activities** (`/crm/tasks`): Track follow-ups and escalation actions alongside the live activity timeline.
12. **Dashboard & Analytics** (`/` & `/analytics`): Monitor real KPIs, query volume, conversion funnel, and export CSV reports.
13. **Team & Roles** (`/admin/team`): Invite teammates by email (Brevo invite email) and assign roles/module access.
14. **Billing & Plans** (`/admin/billing`): Track AI query, chunk, Slack seat, and n8n execution quotas; manage plan tier and payment details.

---

## Module Guide (Exact Sidebar Order)

### MAIN

#### 1. Dashboard — `/`

- **Purpose:** Executive overview of live AI conversations, captured/qualified leads, Slack escalations, quick RAG ingestion, and recent hand-offs.
- **Step-by-step usage (from an empty workspace):**
  1. Switch the top-right timeframe selector between **Last 7 Days**, **Last 30 Days**, and **Last 90 Days** (stored in Zustand `dateRange`).
  2. When empty, the **Lead Conversion & AI Query Volume** chart displays an empty state with shortcuts to **Add your first lead** (`/crm/contacts`) and **Upload knowledge source** (`/ai/knowledge-base`).
  3. To ingest your first website right from the Dashboard, paste a URL into **Knowledge Base Quick Ingestion** (e.g. `https://docs.company.com/pricing`) and click **Crawl & Index**, or click **Add Source** to jump into the source dialog. Click the refresh icon on any row to re-sync.
  4. Once leads exist, inspect **Recent Qualified Leads & Slack Hand-offs**: filter by status (`All`, `Qualified`, `In Progress`, `Escalated`, `Auto-Resolved`), search by text, sort by **Lead Score**, and click any row to open `LeadDetailDrawer` with **Open in Inbox** and **View Contact** links.
  5. Switch the chart tabs between **Overview** (`AI Queries` + `Leads Captured`), **Query Volume** (`AI Queries` + `Slack Escalations`), and **Lead Pipeline** (`Leads Captured` + `Pipeline Value ($)`).
  6. Click **Export Report** to download `kestrel-dashboard-report-<range>.csv`.
- **Under the hood:**
  - Data hook: `useDashboardMetrics(dateRange, "All")` queries `conversations`, `messages`, `contacts_leads`, and `deals` scoped by `workspace_id`, aggregated via `buildDashboardAnalyticsFromLiveTables()` (`lib/crm/mappers.ts`).
  - **KPI cards** (`components/dashboard/kpi-cards.tsx`):
    - **Total Conversations** (count of `conversations` in range)
    - **Leads Captured & Qualified** (count of `contacts_leads` + qualified subset)
    - **Slack Escalation Rate** (`escalated_slack` + `pending_handoff` share)
    - **Estimated Value Saved** (`hoursSaved = round((aiMessages * 8 + totalConvs * 14) / 60)`, valued at `$78/hr` in `lib/crm/mappers.ts`)
  - Quick ingestion calls `useIngestKnowledgeSourceMutation` → `POST /api/n8n/ingest`; re-sync calls `useResyncKnowledgeSourceMutation` → `POST /api/n8n/resync`.
  - Realtime: `useInboxRealtime` invalidates `["dashboard-metrics", workspaceId]` on new messages or conversation updates; `useKnowledgeRealtime` refreshes `["knowledge-sources", workspaceId]`.
- **Depends on / Connects to:**
  - Upstream: **Contacts & Leads**, **Deals Pipeline**, **Conversations Inbox**, **Knowledge Base**.
  - Downstream: Clickable shortcuts to `/crm/inbox`, `/crm/contacts`, and `/ai/knowledge-base`.

---

#### 2. Analytics & Reports — `/analytics`

- **Purpose:** Deeper channel breakdown, resolution efficiency, conversion funnel, and downloadable CSV reporting across the workspace.
- **Step-by-step usage (from an empty workspace):**
  1. Select a date window (**7 Days**, **30 Days**, **90 Days**).
  2. Filter by **Channel** (`All`, `Web Chat`, `Slack Connect`, `Docs & Help`, `Email`, `WhatsApp`) and chart **Series Focus** (`All Series`, `Lead Conversion`, `Escalation Focus`).
  3. Review the 4 KPI cards: **Resolution Rate**, **Average Response Time**, **Lead Conversion Rate**, and **Cost & Hours Saved**.
  4. Inspect the **AI Queries vs. Qualified Leads & Escalations** composed chart, the **Channel & Source Breakdown** bar chart, the 5-stage **AI-to-Revenue Conversion Funnel**, and the **ChannelPerformanceTable**.
  5. Click **Export Analytics** to download the filtered dataset as CSV.
- **Under the hood:**
  - Uses the same `useDashboardMetrics(dateRange, channel)` query and `buildDashboardAnalyticsFromLiveTables()` aggregator over `conversations`, `messages`, `contacts_leads`, and `deals`.
  - Note on DB channel mapping: `channelToDb` maps `WhatsApp` → `web` and `Docs & Help` → `api` because the database check constraint only allows `slack`, `web`, `email`, and `api`.
- **Depends on / Connects to:**
  - Upstream: **Conversations Inbox** (`conversations`, `messages`), **Contacts & Leads** (`contacts_leads`), **Deals Pipeline** (`deals`).
  - Downstream: Standalone reporting & CSV export.

---

### CRM

#### 3. Contacts & Leads — `/crm/contacts`

- **Purpose:** Central directory of manually entered and AI-captured leads with scoring, pipeline stage tracking, bulk actions, and detail inspection.
- **Step-by-step usage (from an empty workspace):**
  1. Click **New Lead** to open `NewLeadDialog`. Enter name, title, company, niche, email, phone, source channel, estimated value, deal stage, and **Lead Score** (1–100, default `50`).
  2. Use the **Pipeline Stage Summary Strip** (5 clickable stage cards) to filter quickly across `New Lead`, `Qualified`, `Proposal Sent`, `Negotiation`, and `Closed Won`.
  3. Switch view tabs: **All Contacts**, **Qualified Leads** (`leadScore >= 80`), **Active Deals** (stage ≠ `Closed Won`), and **Pipeline Stages** (stage ≠ `New Lead`).
  4. Search or filter by **Owner**, **Stage**, and **Score threshold** (`All`, `85+`, `75+`, `60+`).
  5. Select multiple rows to reveal the batch bar: **Move to Qualified**, **Move to Proposal Sent**, **Export Selected**, or **Delete**. Use **Export CSV** to export the table.
  6. Click any row to open `ContactDetailDrawer`: change deal stage, read the **AI Qualification Summary**, add a **Quick Task**, write notes, or jump via **Open in Inbox** / **View Pipeline**.
  7. Row action menu offers: **Inspect Lead Detail**, **Open Inbox Thread**, **Mark as Qualified**, and **Delete Lead**.
- **Under the hood:**
  - Table: `contacts_leads` (RLS: all workspace members can `SELECT`/`INSERT`/`UPDATE`; only `super_admin`, `team_admin`, and `sales_manager` can `DELETE`).
  - Lead scoring logic in `NewLeadDialog` / mutations: `leadScore >= 80` auto-tags the lead as `AI Qualifying` / `Qualified`; `leadScore >= 85` sets the default Slack hint to `#enterprise-inbound` (otherwise `#support-triage`).
  - Hooks: `useContacts()` (`["contacts", workspaceId]`), `useCreateContactLeadMutation`, `useUpdateContactStageMutation`, `useBulkUpdateContactStageMutation`, `useDeleteContactMutation`.
- **Depends on / Connects to:**
  - Upstream: Manual entry, external API/n8n ingestion into `contacts_leads`.
  - Downstream: **Dashboard** hand-offs table, **Deals Pipeline**, **Conversations Inbox**, **Tasks & Activities**, **Analytics & Reports**.

---

#### 4. Deals Pipeline — `/crm/deals`

- **Purpose:** Visual drag-and-drop Kanban board and compact table for tracking deal values, weighted forecasts, and win probabilities across pipeline stages.
- **Step-by-step usage (from an empty workspace):**
  1. Click **Add Deal** to create a deal with title, company, niche, value, stage, expected close date, and notes.
  2. Toggle between **Kanban Board** (drag-and-drop powered by `@dnd-kit`) and **Compact Table**.
  3. Drag cards between the 5 stages. Moving a deal automatically updates its default win probability:
     - `New Lead`: **20%**
     - `Qualified`: **45%**
     - `Proposal Sent`: **65%**
     - `Negotiation`: **85%**
     - `Closed Won`: **100%**
  4. Watch the 4 KPI cards recalculate live: **Total Pipeline**, **Weighted Pipeline**, **Closed Won**, and **AI Qualified Win Probability**.
  5. Filter by **Search**, **Owner**, **Niche**, or **Deal Value** (`$100k+`, `$50k–$99k`, `<$50k`), or click **Export CSV**.
  6. Click any deal card/row to open `DealDetailDrawer`: change stage, edit and click **Save Notes**, or navigate to Inbox/Contacts.
- **Under the hood:**
  - Table: `deals` (columns include `stage`, `value`, `win_probability`, `position`, `ai_assisted`, `notes`, `expected_close_date`; RLS allows all members to read/write and `super_admin`/`team_admin`/`sales_manager` to delete).
  - Hooks: `useDeals()` (`["deals", workspaceId]`), `useCreateDealMutation`, `useMoveDealStageMutation`, `useUpdateDealNotesMutation`.
- **Depends on / Connects to:**
  - Upstream: **Contacts & Leads** (conceptual lead progression).
  - Downstream: **Dashboard** and **Analytics & Reports** (`pipelineUsd`, conversion funnel).

---

#### 5. Conversations Inbox — `/crm/inbox`

- **Purpose:** Three-pane collaborative inbox for viewing AI-handled and human-assisted threads, reading RAG citations, replying manually, and escalating to Slack.
- **Step-by-step usage (from an empty workspace):**
  1. Threads appear once created in `conversations` (via incoming chat/webhook/n8n or API).
  2. Filter threads with the top bucket tabs: **All Threads**, **AI Handled**, **Pending Hand-off**, and **Escalated to Slack**.
  3. Refine with **Assignee** and **Status** filters (`All`, `Unread Only`, `AI Active`, `Needs Escalation`, `Human Assigned`).
  4. In the **left pane**, search threads and sort by **Recent**, **Lead Score**, or **Lowest Confidence**.
  5. In the **center pane**, read the Markdown transcript (`react-markdown`) including event banners and citation chips. Use the composer toolbar (`Bold`, `List`, `Attach`) and click **Send Message** to reply manually as a human agent. Click **Escalate to Slack** to hand the thread off and pause the AI.
  6. In the **right context pane**, inspect **Lead Context**, **AI Agent Persona** (toggle **Pause AI Agent / Take Over** or **Resume AI Agent**), and **Automation & Slack** details.
- **Under the hood:**
  - Tables: `conversations` and `messages` (`sender_role`: `user` | `ai_agent` | `human_agent` | `system`; `citations` JSONB; `metadata` JSONB storing `eventBanner`, `attachmentLabel`, `confidence`).
  - Realtime: `useInboxRealtime` (`hooks/use-inbox-realtime.ts`) subscribes to channel `kestrel-inbox-${workspaceId}` on `messages` (`INSERT`) and `conversations` (`*`), updating `["conversations", workspaceId]`, `["workspace-notifications", workspaceId]`, and `["dashboard-metrics", workspaceId]`.
  - Mutations: `useSendInboxMessageMutation`, `useEscalateConversationToSlackMutation`, `useToggleAiPauseMutation`, `useMarkConversationReadMutation`.
- **Depends on / Connects to:**
  - Upstream: **Contacts & Leads** (`contact_id`), **AI Agent Persona** (`agent_configs`), **Knowledge Base** (citations), **Slack & Integrations** (`slack_channel`), **n8n Workflows**.
  - Downstream: **Dashboard**, **Analytics & Reports**, and **Tasks & Activities** activity timeline.

---

#### 6. Tasks & Activities — `/crm/tasks`

- **Purpose:** Manage human and AI-generated follow-up tasks alongside a unified real-time activity feed from leads, conversations, and n8n runs.
- **Step-by-step usage (from an empty workspace):**
  1. Click **New Task** to add a follow-up with title, description, task type, priority (`Urgent`, `High`, `Medium`, `Low`), and due date.
  2. Track workload via the 4 KPI cards: **Due Today**, **Overdue**, **Upcoming Follow-ups**, and **AI-Generated Actions**.
  3. Switch tabs: **All**, **Open**, **Completed**, and **Escalation Follow-up**. Filter by **Search**, **Priority**, and **Assignee**.
  4. Click the checkmark button on any task to toggle completion (`completed` / `completed_at`).
  5. Scan the right-side **Activity Timeline**, which automatically aggregates recent events from `contacts_leads`, `conversations`, and `n8n_execution_logs`.
- **Under the hood:**
  - Table: `tasks` (RLS: full CRUD for any active workspace member). Note: `"Urgent"` priority in the UI maps to `priority: 'high'` with `task_type` prefixed `'Urgent:'`.
  - Timeline combines `contacts_leads`, `conversations`, and `n8n_execution_logs` queries.
  - Hooks: `useTasks()`, `useCreateTaskMutation`, `useToggleTaskStatusMutation`.
- **Depends on / Connects to:**
  - Upstream: **Contacts & Leads** (quick tasks created from `ContactDetailDrawer`), **Conversations Inbox**, **n8n Workflows**.
  - Downstream: Standalone operational queue.

---

### AI & KNOWLEDGE

#### 7. Knowledge Base — `/ai/knowledge-base`

- **Purpose:** Ingest, manage, re-sync, and preview chunked knowledge sources that ground the RAG AI agent via pgvector.
- **Step-by-step usage (from an empty workspace):**
  1. Pick an ingestion mode tab:
     - **Web URL** (with **Crawl subpages** switch)
     - **File Upload (PDF/Doc/CSV)**
     - **Notion Sync**
     - **API Ingestion**
  2. Set **Sync frequency** (`Hourly`, `Daily`, `Manual`), fill in the URL/file/endpoint details, and click **Index & Chunk**.
  3. Monitor the 4 KPI cards: **Total Indexed Chunks**, **Active Knowledge Sources**, **Connected Automation Pipelines**, and **Avg. Retrieval Latency**.
  4. Filter the sources table by status (`All`, `Indexed`, `Auto-synced`, `Syncing`, `Error`).
  5. Use row actions to **Re-sync**, **View Chunks** (opens `ChunkPreviewDrawer` to inspect chunk text, section tag, tokens, and similarity), or delete a source.
  6. Monitor **Recent Vector & Pipeline Activity** and **Slack & Vector Sync Health** companion cards.
- **Under the hood:**
  - Tables: `knowledge_sources` and `document_chunks` (`embedding vector(1536)` with HNSW cosine index `vector_cosine_ops`, `m=16, ef_construction=64`).
  - Write RLS: restricted to `super_admin`, `team_admin`, and `ai_engineer` (all members can read).
  - API routes:
    - `POST /api/n8n/ingest` (validates membership + role, inserts/marks `syncing`, dispatches signed webhook to n8n).
    - `POST /api/n8n/resync` (re-triggers ingestion for an existing source).
    - `POST /api/n8n/callbacks/ingest` (signed async callback from n8n verifying `x-kestrel-signature`, `x-n8n-webhook-secret`, or `authorization` bearer header; replaces `document_chunks` including 1536-dim embeddings, updates `knowledge_sources`, and writes to `n8n_execution_logs`).
  - Fallback simulation: when n8n webhook URLs are unset/placeholder, `ingest` and `resync` return `mode: "simulation"`, generate 3 deterministic preview chunks via `buildIngestPreviewChunks`, write them into `document_chunks`, and mark the source `indexed`.
  - Realtime: `useKnowledgeRealtime` (`hooks/use-knowledge-realtime.ts`) listens on channel `kestrel-knowledge-${workspaceId}` for `knowledge_sources` (`*`) and `n8n_execution_logs` (`INSERT`), updating `["knowledge-sources", workspaceId]`, `["knowledge-chunks", workspaceId]`, `["workspace-notifications", workspaceId]`, and `["workflow-executions", workspaceId]`.
  - Vector RPC: `match_document_chunks(query_embedding, target_workspace_id, match_threshold, match_count, filter_source_ids)` performs tenant-isolated cosine similarity search against `indexed` sources.
- **Depends on / Connects to:**
  - Upstream: **Settings** (n8n URLs/secret), **n8n Workflows** (ingestion pipeline & async callback).
  - Downstream: **Dashboard** (Quick Ingestion widget), **AI Agent Persona** (source scope selection), **Test Playground**, **Conversations Inbox** (citations).

---

#### 8. AI Agent Persona — `/ai/persona`

- **Purpose:** Configure the AI agent's identity, prompt rules, RAG retrieval guardrails, Slack escalation triggers, and test changes inline before deploying.
- **Step-by-step usage (from an empty workspace):**
  1. Left column — **Identity & Core Persona**: configure **Agent Name**, **Tone & Style**, **Primary LLM Model**, and **System Instructions & Prompt Rules**.
  2. **RAG Retrieval & Guardrails**: set **Top Chunks to Retrieve (k)** (`1–8`), **Confidence Threshold** (`0.50–0.95`), **Temperature** (`0–1`), check **Active Source Scope** checkboxes (pulled from your Knowledge Base sources), and toggle **Require direct source citation** and **Strict Fallback**.
  3. **Slack & CRM Escalation Rules**: configure **Escalate to Human Trigger**, **Slack Alert Channel**, and **Bi-directional CRM Contact & Deal Sync**.
  4. Right column — **Live Sandbox**: click a starter prompt chip or type a message and hit **Send Query**. Review Markdown response, citations, and click **View Debug JSON** to inspect payload metadata. Use **Clear Chat** to reset.
  5. Click **Save Changes** to persist to Supabase, **Reset Defaults** to restore defaults, or **Deploy to Slack** to persist and push the updated persona config to n8n/Slack.
- **Under the hood:**
  - Table: `agent_configs` (`UNIQUE workspace_id`; RLS read by all members, write by `super_admin`, `team_admin`, `ai_engineer`).
  - Actions: `savePersona` mutation updates `agent_configs`; **Deploy to Slack** calls `deployPersonaToSlackAction` (`app/actions/n8n.ts`), which upserts `agent_configs`, logs an n8n execution, and dispatches to the configured n8n webhook if active.
  - Sandbox queries call `POST /api/n8n/playground` (with local fallback when n8n is unconfigured).
- **Depends on / Connects to:**
  - Upstream: **Knowledge Base** (`selected_source_ids`), **Settings** (default LLM provider/model & n8n URLs).
  - Downstream: **Test Playground** (baseline config), **Conversations Inbox** (agent name/persona/channel), **Slack & Integrations**, **n8n Workflows**.

---

#### 9. Test Playground — `/ai/playground`

- **Purpose:** Isolated RAG QA lab for testing prompts, overriding parameters temporarily, inspecting retrieved chunks, comparing scenario presets, and viewing raw n8n/Slack payloads.
- **Step-by-step usage (from an empty workspace):**
  1. Choose a **Scenario Preset** and model from the control bar, and toggle **Source Scope** chips.
  2. Click **Tune Parameters** to open the collapsible override bar: adjust **Temperature**, **Top-K Chunks**, **Strict Fallback**, and a **Local System Prompt Override** (does not overwrite saved `agent_configs`).
  3. Send prompts in the left transcript pane (**Send Query** / **Clear**).
  4. Inspect the right **Retrieval & Payload Inspector** across 3 tabs:
     - **Chunks** — exact retrieved knowledge chunks and similarity metadata
     - **n8n / Slack Payload** — request/response JSON (also toggled via **Payload Debug**)
     - **Compare Presets** — side-by-side comparison across presets
  5. Review the latency, tokens, and confidence threshold readout bar, or jump to **Persona Studio** (`/ai/persona`) to make overrides permanent.
- **Under the hood:**
  - Calls `usePlaygroundQueryMutation` → `POST /api/n8n/playground` (allowed for any active workspace member).
  - Server loads `agent_configs` + merges any request `overrides`. If a live n8n playground webhook is configured (and not a placeholder), it dispatches there with HMAC signing. Otherwise it falls back cleanly to `evaluateServerRagTurn` (keyword overlap against real `document_chunks` + `simulateRagTurn` guardrails) and returns `mode: "simulation"`.
  - Every run logs to `n8n_execution_logs` and invalidates `["workflow-executions", workspaceId]`.
- **Depends on / Connects to:**
  - Upstream: **Knowledge Base** (`document_chunks`), **AI Agent Persona** (`agent_configs`), **Settings** (n8n URLs).
  - Downstream: **n8n Workflows** (execution history logs).

---

### AUTOMATION

#### 10. n8n Workflows — `/automation/workflows`

- **Purpose:** Register, edit, toggle, inspect, and test n8n automation pipelines, webhook endpoints, and execution/error logs.
- **Step-by-step usage (from an empty workspace):**
  1. Click **DB Blueprint** in the header to view the dynamic workflow blueprint JSON (`N8N_DYNAMIC_WORKFLOW_BLUEPRINTS` & `docs/n8n-workflows-blueprint.json`) for importing into n8n.
  2. Click **New Workflow** (`NewWorkflowModal`): enter **Workflow Name**, **Trigger Type** (`Webhook`, `Slack Event`, `Cron / Scheduled`), **Target Slack Channel**, **Trigger Event Label**, comma-separated **Pipeline Nodes**, and **Description**, then click **Create Workflow**.
  3. Switch the 4 tabs:
     - **Active Workflows** — toggle active switches, view pipeline step chain, copy webhook URL, open **View Runs** or **Edit in n8n** (`WorkflowInspectDrawer`: edit fields/raw JSON and click **Save Blueprint**, or inspect runs).
     - **Execution History** — click **Inspect Payload** (`ExecutionPayloadModal`) or **Retry Run** on non-Success rows.
     - **Webhook Endpoints** — click **Test Webhook** (`WebhookTestModal`), edit the sample JSON body, and click **Send Test POST**.
     - **Error Logs** — filtered view of failed/warning runs.
  4. Use header filters (`All Triggers`, `All Statuses`) and **Refresh Logs**.
  5. Monitor the 4 KPI cards: **Total Executions (24h)**, **Active n8n Pipelines**, **Avg Execution Time**, and **Slack Channels & Daily Events**.
- **Under the hood:**
  - Tables: `n8n_workflows` and `n8n_execution_logs` (write RLS: `super_admin`, `team_admin`, `ai_engineer`).
  - Outbound security (`lib/n8n/client.ts`): `validateOutboundWebhookUrl` blocks localhost, loopback, RFC1918 private IPs, link-local/metadata (`169.254.x.x`, `metadata.google.internal`), CGNAT, and requires HTTPS unless matching the server-configured `N8N_BASE_URL`.
  - Signing headers on every outbound POST: `X-Kestrel-Timestamp`, `X-Kestrel-Workspace-Id`, `X-Kestrel-Event`, plus `X-Kestrel-Signature: sha256=<HMAC-SHA256>` and `Authorization: Bearer <secret>` when `N8N_WEBHOOK_SECRET` / DB secret is set.
  - Config resolution order: server env vars (`N8N_BASE_URL`, `N8N_WEBHOOK_SECRET`, `N8N_*_WEBHOOK_URL`) take precedence over `workspace_secrets`. When `N8N_BASE_URL` is configured, default webhook paths resolve to `/webhook/kestrel-ingest`, `/webhook/kestrel-playground`, `/webhook/kestrel-resync`, and `/webhook/kestrel-test`.
  - **Send Test POST** calls `POST /api/n8n/test-webhook` via `useTestN8nWebhookMutation`, logging results to `n8n_execution_logs` (also streamed live via `useKnowledgeRealtime`).
- **Depends on / Connects to:**
  - Upstream: **Settings** (n8n Base URL & webhook URLs).
  - Downstream: **Knowledge Base**, **Test Playground**, **AI Agent Persona**, **Slack & Integrations**, **Tasks & Activities** timeline.

---

#### 11. Slack & Integrations — `/automation/integrations`

- **Purpose:** Manage Slack channel routing/escalation mappings and inspect connected ecosystem infrastructure cards.
- **Step-by-step usage (from an empty workspace):**
  1. Check the header banner (`<Workspace> · Slack Connect`). Click **Test Connection** to send a live connectivity ping through `/api/n8n/test-webhook`.
  2. Click **Add Channel Mapping** to register a Slack channel (`#channel-name`), purpose, event type, routing rule, and agent behavior.
  3. In the **Slack Channel Routing & Escalation Matrix** table, toggle a channel active/inactive, click **Edit** to update rules, or click **Test** to simulate a channel alert.
  4. Below the matrix, browse the **Connected Ecosystem & Infrastructure** cards (Slack, n8n, Vector Store, CRM Sync, Calendar, Webhook API) and use **Configure** to inspect details.
- **Under the hood:**
  - Table: `slack_routings` (`UNIQUE (workspace_id, slack_channel)`; write RLS: `super_admin`, `team_admin`, `ai_engineer`).
  - Header **Test Connection** executes `useTestN8nWebhookMutation` → `POST /api/n8n/test-webhook`.
  - Ecosystem card statuses are derived live from `slack_routings`, `n8n_workflows`, `workspace_secrets.n8n_base_url`, and `workspace_api_keys`.
- **Depends on / Connects to:**
  - Upstream: **Settings** (`n8n_base_url`, API keys), **n8n Workflows**.
  - Downstream: **Conversations Inbox** (escalation channel metadata), **AI Agent Persona** (`slack_alert_channel`).

---

### ADMIN

#### 12. Team & Roles — `/admin/team`

- **Purpose:** Invite teammates, manage RBAC roles and module access, and inspect workspace seat counts.
- **Step-by-step usage (from an empty workspace):**
  1. Review the 4 KPI cards: **Total Seats Used**, **Active Admins**, **Support & Sales Agents**, and **Pending Invitations**.
  2. Click **Role Permissions Matrix** to review capability boundaries per role.
  3. Click **Invite Team Member**: enter name, email, department, role (`super_admin`, `team_admin`, `sales_manager`, `ai_engineer`, `support_agent`), and module access. This inserts a `pending`/`invited` row and sends a Brevo invite email (if configured).
  4. Filter the member table by role or status. Use **Edit** to modify role/department/access, **Resend** on pending rows, or the trash icon to remove a member (disabled for `super_admin`).
  5. When an invited user signs up or logs in with the matching email, `lib/workspace-context.ts` automatically activates their membership row.
- **Under the hood:**
  - Table: `workspace_members` (RLS: members can read their workspace; `super_admin` and `team_admin` can insert/update/delete).
  - Server Action: `inviteWorkspaceMemberAction` (`app/actions/crm-admin.ts`) calls `sendWorkspaceInviteEmail()` (`lib/email/resend.ts` → Brevo v3 REST API `https://api.brevo.com/v3/smtp/email`). Safely skips with `{ ok: false, skipped: true }` if `BREVO_API_KEY` or `BREVO_FROM_EMAIL` is missing or a placeholder.
- **Depends on / Connects to:**
  - Upstream: Onboarding creates the initial `super_admin` member; **Billing & Plans** tracks `team_seats_limit`.
  - Downstream: Controls RLS access and owner/assignee lists across all modules.

---

#### 13. Billing & Plans — `/admin/billing`

- **Purpose:** Track subscription tier, usage quotas (AI queries, vector chunks, Slack seats, n8n executions), payment method, and invoice history.
- **Step-by-step usage (from an empty workspace):**
  1. Review the current plan card and the 4 quota bars: **Total AI Queries**, **Vector DB Chunks**, **Slack Connected Seats**, and **n8n Executions**.
  2. Click **Upgrade Plan** to switch between **Starter** (`$99/mo` annual / `$124/mo` monthly), **Growth** (`$179/mo` / `$219/mo`), and **Enterprise Pro** (`$299/mo` / `$369/mo`).
  3. Click **Manage Payment Method** to update billing email, card brand, last 4 digits, and expiry metadata.
  4. In **Billing & Invoice History**, click **Download PDF** on any invoice row to export a statement receipt.
- **Under the hood:**
  - Tables: `billing_subscriptions` (`UNIQUE workspace_id`) and `billing_invoices` (admin-only RLS: `super_admin` / `team_admin`; delete `super_admin` only).
  - Server Actions: `updateBillingPlanAction` and `updateBillingPaymentAction` in `app/actions/crm-admin.ts`.
- **Depends on / Connects to:**
  - Upstream: Initialized automatically during `/onboarding`; seat count connects with **Team & Roles**.
  - Downstream: Admin-only financial management.

---

#### 14. Settings — `/admin/settings`

- **Purpose:** Workspace configuration, security policies, API key management, encrypted LLM/BYOK credentials, and n8n webhook URL configuration.
- **Step-by-step usage (from an empty workspace):**
  1. **Workspace Info** tab: set workspace name, industry, timezone, default AI tone, toggles (**Auto-sync URLs daily**, **PII redaction**, **Auto-create CRM contacts**), and **Save Changes**. Change **Appearance** (`Light` / `Dark` / `System`) and **Collapsed Sidebar** preference.
  2. **Security & API Keys** tab: toggle **Require 2FA** and **Idle Session Timeout**, click **Save Security Policy**. Click **Generate New API Key** (name + scope: `read_write`, `read_only`, or `webhook_ingestion`)—copy the secret immediately from the one-time green banner—or revoke existing keys.
  3. **LLM & BYOK Config** tab: choose provider (`OpenAI`, `Anthropic`, `Google Gemini`), default model, enter optional BYOK OpenAI/Anthropic keys (stored encrypted), and click **Save LLM Config**.
  4. **n8n & Integration Settings** tab: enter **n8n Base URL** and optional explicit **Ingestion**, **Chat**, and **Re-sync** webhook URLs, click **Save Integration Settings**, and verify via **Test Webhook Connection**.
- **Under the hood:**
  - Tables:
    - `workspaces` (profile, tone, theme preference, security/sync flags; write RLS: `super_admin`, `team_admin`).
    - `workspace_api_keys` (stores only `key_prefix` and SHA-256 `key_hash`; admin-only RLS).
    - `workspace_secrets` (AES-256-GCM ciphertexts + `*_last4` display hints for BYOK & HMAC secrets, plus n8n URLs; admin-only RLS).
  - Server Actions (`app/actions/workspace.ts`): `saveWorkspaceSettingsAction`, `createWorkspaceApiKeyAction`, `revokeWorkspaceApiKeyAction`.
  - Theme updates Zustand (`themePreference`) immediately and persists `theme_preference` to `workspaces` on **Save Changes**.
- **Depends on / Connects to:**
  - Upstream: Onboarding creates `workspaces`.
  - Downstream: Supplies LLM defaults and n8n webhook endpoints to **Knowledge Base**, **AI Agent Persona**, **Test Playground**, **n8n Workflows**, and **Slack & Integrations**.

---

## Honest Implementation Notes & Current Limitations

These details reflect the exact current behavior of the codebase so operators know what is live vs. simulated/simplified:

1. **Dashboard & Analytics zeroed deltas / response time:** `conversationsDeltaPct`, `leadsDeltaPct`, `escalationDeltaPct`, `conversionDeltaPct`, and `avgFirstResponseSec` are currently returned as `0` in `buildDashboardAnalyticsFromLiveTables` (no historical baseline window query yet).
2. **Estimated Value Saved rate label mismatch:** `lib/crm/mappers.ts` calculates `valueSavedUsd = hoursSaved * 78`, whereas `components/dashboard/kpi-cards.tsx` displays subtitle text referencing `$60/hr benchmark` (only shown when `avgFirstResponseSec > 0`, so currently it displays `"Awaiting live conversation data"`).
3. **Derived daily/24h counters:** `mapWorkflowRowToUi` estimates `runsToday = round(run_count / 12)`, and `mapSlackRoutingRowToUi` estimates `messages24h = round(messages_forwarded_30d / 18)`.
4. **Channel breakdown date filter scope:** On Dashboard/Analytics, the `channels[]` summary array aggregates across all `conversations`/`contacts` rather than only the date-filtered subset; DB channel constraint only accepts `slack`, `web`, `email`, `api` (`WhatsApp` → `web`, `Docs & Help` → `api`).
5. **Knowledge Base file uploads & Inbox attachments:** The File Upload tab records `/uploads/knowledge/<fileName>` and forwards metadata to `POST /api/n8n/ingest` without uploading raw binary bytes to Supabase Storage. Inbox **Attach** picks from a static list of 3 sample document labels stored in `messages.metadata.attachmentLabel`.
6. **Simulation fallback when n8n is unconfigured:** If n8n webhook URLs are unset or placeholders (`n8n.kestrelcrm.io`, `n8n.enterprise-cloud.io`, `example.com`, `n8n.example.com`), `ingest`/`resync` write 3 deterministic preview chunks via `buildIngestPreviewChunks` (without vector embeddings), and `playground` falls back to `evaluateServerRagTurn` (keyword overlap against real `document_chunks` + `simulateRagTurn` guardrails).
7. **Inbox Slack Escalation button:** Clicking **Escalate to Slack** sets `conversations.status = 'escalated_slack'`, sets `ai_paused = true`, and inserts a `system` message—it does not automatically fire an outbound n8n/Slack webhook on click (outbound Slack Block Kit alerts are handled by n8n workflows when connected).
8. **Foreign keys on manual creation forms:** `createContactLeadMutation` leaves `owner_id` null (displaying `"Kestrel AI"`), `createDealMutation` leaves `contact_id`/`owner_id` null, and `createTaskMutation` leaves `contact_id`/`deal_id`/`assigned_to` null.
9. **Integrations toggles & Test Channel Alert:** Individual ecosystem card toggles update TanStack Query cache locally (Slack routing rows and n8n URLs persist to Supabase). Row **Test** button on Slack routing increments cache counters with a toast, whereas the header **Test Connection** button actually calls `POST /api/n8n/test-webhook`.
10. **Team "Resend" invite button:** Displays a toast reminder without re-calling Brevo email dispatch.
11. **Billing & Invoices:** `updateBillingPlanAction` and `updateBillingPaymentAction` persist directly to `billing_subscriptions` without Stripe Checkout/webhook integration yet. Invoice **Download PDF** downloads a `.txt` receipt generated client-side.
12. **Playground initial preview:** On initial mount, `PlaygroundViewBody` renders a preview turn generated locally via `simulateRagTurn` for `presets[0]` before you submit a live request to `POST /api/n8n/playground`.
13. **Role Permissions Matrix vs. SQL RLS:** The UI matrix displays `Team Admin` unchecked for `Modify n8n Workflows & Slack Routing`, while SQL RLS grants `team_admin` write access alongside `super_admin` and `ai_engineer`. The UI matrix shows `Support Agent` checked for Knowledge Base & Persona, while SQL RLS restricts writes on `knowledge_sources`, `document_chunks`, and `agent_configs` to `super_admin`, `team_admin`, and `ai_engineer`.
14. **Realtime publication checklist:** Migration `002_realtime_knowledge_and_logs.sql` enables Supabase Realtime on `knowledge_sources`, `document_chunks`, and `n8n_execution_logs`. Ensure `conversations` and `messages` are also enabled in your Supabase Realtime publication for live Inbox updates.
15. **One-time API key visibility:** Full API key plaintext is shown only once upon creation; only `key_prefix` and SHA-256 `key_hash` are persisted in `workspace_api_keys`.

---

## Reference Tables

### A. Supabase Tables & RLS Summary (17 Tables)

All tables enforce Row-Level Security via `is_workspace_member(workspace_id)` and `has_workspace_role(workspace_id, allowed_roles)`.

| # | Table | Purpose | Read RLS | Write RLS |
|---|---|---|---|---|
| 1 | `workspaces` | Tenant profile, theme, tone, sync & security flags | Member | `INSERT`: authenticated; `UPDATE`: `super_admin`, `team_admin`; `DELETE`: `super_admin` |
| 2 | `workspace_members` | Users, roles, department, status, module access | Member or self (`user_id = auth.uid()`) | `super_admin`, `team_admin` |
| 3 | `billing_subscriptions` | Plan tier, cycle, quotas, card display metadata | `super_admin`, `team_admin` | `super_admin`, `team_admin` (`DELETE`: `super_admin`) |
| 4 | `billing_invoices` | Invoice history & PDF storage path | `super_admin`, `team_admin` | `super_admin`, `team_admin` (`DELETE`: `super_admin`) |
| 5 | `workspace_api_keys` | Hashed API keys (`key_prefix`, `key_hash`, `scope`) | `super_admin`, `team_admin` | `super_admin`, `team_admin` |
| 6 | `workspace_secrets` | Encrypted BYOK/HMAC secrets & n8n webhook URLs | `super_admin`, `team_admin` | `super_admin`, `team_admin` |
| 7 | `contacts_leads` | Leads, score (`0..100`), stage, AI summary, notes | Member | `INSERT`/`UPDATE`: member; `DELETE`: `super_admin`, `team_admin`, `sales_manager` |
| 8 | `deals` | Pipeline deals, value, stage, probability, position | Member | `INSERT`/`UPDATE`: member; `DELETE`: `super_admin`, `team_admin`, `sales_manager` |
| 9 | `conversations` | Thread metadata, status, `ai_paused`, confidence | Member | `INSERT`/`UPDATE`: member; `DELETE`: `super_admin`, `team_admin` |
| 10 | `messages` | Markdown messages, `sender_role`, citations, metadata | Member | `INSERT`/`UPDATE`: member; `DELETE`: `super_admin`, `team_admin` |
| 11 | `tasks` | Follow-ups, priority, `is_ai_generated`, due dates | Member | Member (full CRUD) |
| 12 | `knowledge_sources` | Website/PDF/Doc/Notion/API sources & sync state | Member | `super_admin`, `team_admin`, `ai_engineer` |
| 13 | `document_chunks` | Chunk text, metadata, `vector(1536)` + HNSW index | Member | `super_admin`, `team_admin`, `ai_engineer` |
| 14 | `agent_configs` | Persona, prompt, LLM model, RAG & Slack guardrails | Member | `super_admin`, `team_admin`, `ai_engineer` (`DELETE`: admins) |
| 15 | `n8n_workflows` | Workflow definitions, trigger, steps, stats | Member | `super_admin`, `team_admin`, `ai_engineer` |
| 16 | `n8n_execution_logs` | Run status, duration, request/response payloads | Member | `super_admin`, `team_admin`, `ai_engineer` (`DELETE`: admins) |
| 17 | `slack_routings` | Slack channel mappings, rules, 30d forward count | Member | `super_admin`, `team_admin`, `ai_engineer` |

### B. API Routes & Server Actions

| Type | Endpoint / Action | File | Auth / Allowed Roles | Primary Effect |
|---|---|---|---|---|
| API Route | `POST /api/n8n/ingest` | `app/api/n8n/ingest/route.ts` | `super_admin`, `team_admin`, `ai_engineer` | Dispatches source ingestion to n8n (or simulates preview chunks) |
| API Route | `POST /api/n8n/resync` | `app/api/n8n/resync/route.ts` | `super_admin`, `team_admin`, `ai_engineer` | Re-triggers n8n sync for an existing `knowledge_sources` row |
| API Route | `POST /api/n8n/playground` | `app/api/n8n/playground/route.ts` | Any active workspace member | Executes RAG query via n8n or `evaluateServerRagTurn` fallback |
| API Route | `POST /api/n8n/test-webhook` | `app/api/n8n/test-webhook/route.ts` | `super_admin`, `team_admin`, `ai_engineer` | Sends signed test POST to n8n & records `n8n_execution_logs` |
| API Route | `POST /api/n8n/callbacks/ingest` | `app/api/n8n/callbacks/ingest/route.ts` | HMAC/secret signature (`verifyN8nCallbackSignature`) | Saves chunked text + 1536-dim embeddings & updates source status |
| Server Action | `createInitialWorkspaceAction` | `app/actions/workspace.ts` | Authenticated user (uses admin client) | Atomic onboarding: `workspaces`, `workspace_members`, `agent_configs`, `billing_subscriptions` + Brevo welcome email |
| Server Action | `saveWorkspaceSettingsAction` | `app/actions/workspace.ts` | `super_admin`, `team_admin` | Updates `workspaces` & encrypted `workspace_secrets` |
| Server Action | `createWorkspaceApiKeyAction` | `app/actions/workspace.ts` | `super_admin`, `team_admin` | Generates key, saves prefix + SHA-256 hash, returns secret once |
| Server Action | `revokeWorkspaceApiKeyAction` | `app/actions/workspace.ts` | `super_admin`, `team_admin` | Marks `workspace_api_keys.revoked_at` |
| Server Action | `inviteWorkspaceMemberAction` | `app/actions/crm-admin.ts` | `super_admin`, `team_admin` | Creates pending `workspace_members` row + Brevo invite email |
| Server Action | `updateBillingPlanAction` | `app/actions/crm-admin.ts` | `super_admin`, `team_admin` | Updates plan tier/cycle/quotas in `billing_subscriptions` |
| Server Action | `updateBillingPaymentAction` | `app/actions/crm-admin.ts` | `super_admin`, `team_admin` | Updates card display details & billing email |
| Server Action | `deployPersonaToSlackAction` | `app/actions/n8n.ts` | `super_admin`, `team_admin`, `ai_engineer` | Persists `agent_configs` & dispatches persona sync to n8n/Slack |

### C. Environment Variables (`.env.example`)

| Variable | Scope | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | Server-only | Gemini AI API key (if using Gemini models server-side) |
| `APP_URL` | Server-only | Hosted app origin used for redirects, callbacks, and links |
| `NEXT_PUBLIC_SITE_URL` | Client + Server | Optional explicit site URL override for Supabase Auth redirects |
| `NEXT_PUBLIC_SUPABASE_URL` | Client + Server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client + Server | Supabase anonymous public key (RLS enforced) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only | Admin key used strictly in onboarding & n8n ingest callbacks |
| `N8N_BASE_URL` | Server-only | Base URL for n8n instance (auto-builds `/webhook/kestrel-*` routes) |
| `N8N_WEBHOOK_SECRET` | Server-only | Shared HMAC-SHA256 / Bearer secret for signing & verifying n8n calls |
| `N8N_INGEST_WEBHOOK_URL` | Server-only | Explicit override for ingestion webhook |
| `N8N_PLAYGROUND_WEBHOOK_URL` | Server-only | Explicit override for playground RAG webhook |
| `N8N_RESYNC_WEBHOOK_URL` | Server-only | Explicit override for source re-sync webhook |
| `N8N_TEST_WEBHOOK_URL` | Server-only | Explicit override for connection/webhook test endpoint |
| `BREVO_API_KEY` | Server-only | Brevo v3 REST API key for `lib/email/resend.ts` transactional emails |
| `BREVO_FROM_EMAIL` | Server-only | Verified sender email address in Brevo |
| `BREVO_FROM_NAME` | Server-only | Optional sender display name (defaults to `Kestrel CRM`) |
