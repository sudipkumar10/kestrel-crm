-- ============================================================================
-- Kestrel CRM: Enterprise 24/7 AI Sales & Support SaaS CRM
-- Migration 001: Initial Multi-Tenant Schema, pgvector, Indexes & RLS
-- Idempotent PostgreSQL / Supabase migration script
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extensions
-- ----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

SET search_path TO public, extensions;

-- ----------------------------------------------------------------------------
-- 2. Shared Trigger Utilities
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Multi-Tenant Core & Admin Tables
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  industry text NOT NULL DEFAULT 'B2B SaaS & Enterprise Cloud',
  timezone text NOT NULL DEFAULT 'America/Los_Angeles (UTC-08:00)',
  default_tone text NOT NULL DEFAULT 'Consultative & Executive'
    CHECK (default_tone IN (
      'Consultative & Executive',
      'Direct & Technical',
      'Warm & Conversational'
    )),
  theme_preference text NOT NULL DEFAULT 'light'
    CHECK (theme_preference IN ('light', 'dark', 'system')),
  auto_sync_urls_daily boolean NOT NULL DEFAULT true,
  require_2fa boolean NOT NULL DEFAULT true,
  session_timeout_minutes integer NOT NULL DEFAULT 60
    CHECK (session_timeout_minutes > 0),
  pii_redaction_enabled boolean NOT NULL DEFAULT true,
  auto_crm_sync_enabled boolean NOT NULL DEFAULT true,
  default_currency text NOT NULL DEFAULT 'USD ($)',
  business_hours text NOT NULL DEFAULT 'Mon–Fri · 08:00–18:00 PT (AI Active 24/7)',
  data_retention_days integer NOT NULL DEFAULT 365
    CHECK (data_retention_days > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  avatar_url text,
  department text NOT NULL DEFAULT 'Revenue Operations',
  role text NOT NULL DEFAULT 'support_agent'
    CHECK (role IN (
      'super_admin',
      'team_admin',
      'sales_manager',
      'ai_engineer',
      'support_agent'
    )),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('active', 'pending', 'invited')),
  module_access text[] NOT NULL DEFAULT ARRAY['CRM', 'Knowledge Base']::text[],
  last_active_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_workspace_members_email UNIQUE (workspace_id, email)
);

CREATE TABLE IF NOT EXISTS public.billing_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  plan_tier text NOT NULL DEFAULT 'enterprise_pro'
    CHECK (plan_tier IN ('starter', 'growth', 'enterprise_pro')),
  billing_cycle text NOT NULL DEFAULT 'annual'
    CHECK (billing_cycle IN ('monthly', 'annual')),
  monthly_price_usd integer NOT NULL DEFAULT 299 CHECK (monthly_price_usd >= 0),
  ai_queries_used integer NOT NULL DEFAULT 0 CHECK (ai_queries_used >= 0),
  ai_queries_limit integer NOT NULL DEFAULT 50000 CHECK (ai_queries_limit > 0),
  vector_chunks_used integer NOT NULL DEFAULT 0 CHECK (vector_chunks_used >= 0),
  vector_chunks_limit integer NOT NULL DEFAULT 100000 CHECK (vector_chunks_limit > 0),
  slack_seats_used integer NOT NULL DEFAULT 0 CHECK (slack_seats_used >= 0),
  slack_seats_limit integer NOT NULL DEFAULT 15 CHECK (slack_seats_limit > 0),
  n8n_executions_used integer NOT NULL DEFAULT 0 CHECK (n8n_executions_used >= 0),
  n8n_executions_limit integer NOT NULL DEFAULT 100000 CHECK (n8n_executions_limit > 0),
  team_seats_limit integer NOT NULL DEFAULT 15 CHECK (team_seats_limit > 0),
  card_brand text,
  card_last4 text CHECK (card_last4 IS NULL OR char_length(card_last4) = 4),
  card_expiry text,
  billing_email text,
  renewal_date date NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '30 days')::date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.billing_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES public.billing_subscriptions(id) ON DELETE SET NULL,
  invoice_number text NOT NULL,
  billing_date date NOT NULL,
  description text NOT NULL,
  amount_usd integer NOT NULL CHECK (amount_usd >= 0),
  status text NOT NULL DEFAULT 'paid'
    CHECK (status IN ('paid', 'pending', 'void')),
  pdf_storage_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_billing_invoices_number UNIQUE (workspace_id, invoice_number)
);

CREATE TABLE IF NOT EXISTS public.workspace_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  name text NOT NULL,
  key_prefix text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  scope text NOT NULL DEFAULT 'read_write'
    CHECK (scope IN ('read_write', 'read_only', 'webhook_ingestion')),
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_secrets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  llm_provider text NOT NULL DEFAULT 'openai'
    CHECK (llm_provider IN ('openai', 'anthropic', 'gemini')),
  default_model text NOT NULL DEFAULT 'gpt-4o-mini',
  byok_openai_key_ciphertext text,
  byok_openai_key_last4 text,
  byok_anthropic_key_ciphertext text,
  byok_anthropic_key_last4 text,
  n8n_base_url text,
  n8n_ingestion_webhook_url text,
  n8n_chat_webhook_url text,
  n8n_resync_webhook_url text,
  n8n_webhook_hmac_secret_ciphertext text,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. CRM & Activity Tables
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contacts_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  owner_id uuid REFERENCES public.workspace_members(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  title text,
  company text NOT NULL,
  niche text,
  email text NOT NULL,
  phone text,
  channel text NOT NULL DEFAULT 'web'
    CHECK (channel IN ('slack', 'web', 'email', 'api')),
  lead_score integer NOT NULL DEFAULT 50 CHECK (lead_score BETWEEN 0 AND 100),
  deal_stage text NOT NULL DEFAULT 'new_lead'
    CHECK (deal_stage IN (
      'new_lead',
      'qualified',
      'proposal_sent',
      'negotiation',
      'closed_won'
    )),
  estimated_value numeric(12, 2) NOT NULL DEFAULT 0 CHECK (estimated_value >= 0),
  ai_status text NOT NULL DEFAULT 'AI Qualifying',
  handoff_status text NOT NULL DEFAULT 'In Progress',
  ai_action text,
  slack_channel text,
  ai_summary text,
  notes jsonb NOT NULL DEFAULT '[]'::jsonb,
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_contacts_leads_email UNIQUE (workspace_id, email)
);

CREATE TABLE IF NOT EXISTS public.deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES public.contacts_leads(id) ON DELETE SET NULL,
  owner_id uuid REFERENCES public.workspace_members(id) ON DELETE SET NULL,
  title text NOT NULL,
  company text NOT NULL,
  niche text,
  stage text NOT NULL DEFAULT 'new_lead'
    CHECK (stage IN (
      'new_lead',
      'qualified',
      'proposal_sent',
      'negotiation',
      'closed_won'
    )),
  value numeric(12, 2) NOT NULL DEFAULT 0 CHECK (value >= 0),
  win_probability integer NOT NULL DEFAULT 25
    CHECK (win_probability BETWEEN 0 AND 100),
  position integer NOT NULL DEFAULT 0,
  ai_assisted boolean NOT NULL DEFAULT true,
  notes text,
  expected_close_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES public.contacts_leads(id) ON DELETE SET NULL,
  channel text NOT NULL DEFAULT 'web'
    CHECK (channel IN ('slack', 'web', 'email', 'api')),
  status text NOT NULL DEFAULT 'ai_handled'
    CHECK (status IN (
      'ai_handled',
      'pending_handoff',
      'escalated_slack',
      'resolved'
    )),
  ai_paused boolean NOT NULL DEFAULT false,
  confidence_score numeric(4, 3) NOT NULL DEFAULT 0.900
    CHECK (confidence_score >= 0 AND confidence_score <= 1),
  intent text,
  assigned_to uuid REFERENCES public.workspace_members(id) ON DELETE SET NULL,
  slack_channel text,
  escalation_trigger text,
  unread boolean NOT NULL DEFAULT true,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  sender_role text NOT NULL
    CHECK (sender_role IN ('user', 'ai_agent', 'human_agent', 'system')),
  sender_name text,
  content_markdown text NOT NULL,
  citations jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES public.contacts_leads(id) ON DELETE SET NULL,
  deal_id uuid REFERENCES public.deals(id) ON DELETE SET NULL,
  assigned_to uuid REFERENCES public.workspace_members(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'completed', 'escalation_followup')),
  priority text NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('low', 'medium', 'high')),
  task_type text NOT NULL DEFAULT 'Follow-up',
  is_ai_generated boolean NOT NULL DEFAULT false,
  due_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. AI, Knowledge Base & Automation Tables
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.knowledge_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  source_type text NOT NULL
    CHECK (source_type IN ('website_url', 'pdf', 'doc', 'notion', 'api')),
  source_url text NOT NULL,
  sync_status text NOT NULL DEFAULT 'syncing'
    CHECK (sync_status IN ('indexed', 'syncing', 'error')),
  auto_sync boolean NOT NULL DEFAULT true,
  sync_frequency text NOT NULL DEFAULT 'Daily'
    CHECK (sync_frequency IN ('Hourly', 'Daily', 'Manual')),
  chunk_count integer NOT NULL DEFAULT 0 CHECK (chunk_count >= 0),
  size_label text,
  last_synced_at timestamptz,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.document_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES public.knowledge_sources(id) ON DELETE CASCADE,
  chunk_index integer NOT NULL CHECK (chunk_index >= 0),
  content text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  embedding vector(1536),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_document_chunks_source_idx UNIQUE (source_id, chunk_index)
);

CREATE TABLE IF NOT EXISTS public.agent_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  agent_name text NOT NULL DEFAULT 'Kestrel Concierge',
  role_title text NOT NULL DEFAULT '24/7 Revenue & Technical Support Specialist',
  tone text NOT NULL DEFAULT 'Consultative & Executive'
    CHECK (tone IN (
      'Consultative & Executive',
      'Direct & Technical',
      'Warm & Conversational'
    )),
  llm_model text NOT NULL DEFAULT 'gpt-4o-mini',
  greeting_message text NOT NULL DEFAULT 'Hello! I can help with product architecture, enterprise security documentation, pricing tiers, or connecting you directly with an account executive.',
  system_prompt text NOT NULL DEFAULT 'You are Kestrel Concierge, an enterprise sales and support assistant. Ground every claim in retrieved knowledge chunks and cite sources.',
  temperature numeric(3, 2) NOT NULL DEFAULT 0.20
    CHECK (temperature >= 0 AND temperature <= 2),
  top_k integer NOT NULL DEFAULT 4 CHECK (top_k BETWEEN 1 AND 20),
  confidence_threshold numeric(3, 2) NOT NULL DEFAULT 0.72
    CHECK (confidence_threshold >= 0 AND confidence_threshold <= 1),
  selected_source_ids uuid[] NOT NULL DEFAULT ARRAY[]::uuid[],
  require_citations boolean NOT NULL DEFAULT true,
  strict_fallback boolean NOT NULL DEFAULT true,
  escalate_on_trigger boolean NOT NULL DEFAULT true,
  slack_alert_channel text NOT NULL DEFAULT '#sales-escalations',
  sync_qualified_leads boolean NOT NULL DEFAULT true,
  escalation_rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.n8n_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  trigger_type text NOT NULL
    CHECK (trigger_type IN ('webhook', 'slack_event', 'cron')),
  trigger_label text NOT NULL,
  steps_pipeline jsonb NOT NULL DEFAULT '[]'::jsonb,
  webhook_url text,
  is_active boolean NOT NULL DEFAULT true,
  run_count integer NOT NULL DEFAULT 0 CHECK (run_count >= 0),
  success_rate_pct numeric(5, 2) NOT NULL DEFAULT 100.00
    CHECK (success_rate_pct >= 0 AND success_rate_pct <= 100),
  avg_duration_ms integer NOT NULL DEFAULT 0 CHECK (avg_duration_ms >= 0),
  last_run_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.n8n_execution_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  workflow_id uuid NOT NULL REFERENCES public.n8n_workflows(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('success', 'warning', 'failed')),
  trigger_source text,
  duration_ms integer NOT NULL DEFAULT 0 CHECK (duration_ms >= 0),
  request_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  response_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_message text,
  executed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.slack_routings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  slack_channel text NOT NULL,
  purpose text,
  event_type text NOT NULL,
  routing_rule text NOT NULL,
  agent_behavior text,
  messages_forwarded_30d integer NOT NULL DEFAULT 0
    CHECK (messages_forwarded_30d >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_slack_routings_channel UNIQUE (workspace_id, slack_channel)
);

-- ----------------------------------------------------------------------------
-- 6. Updated-At Triggers
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'workspaces',
    'billing_subscriptions',
    'workspace_secrets',
    'deals',
    'agent_configs',
    'n8n_workflows',
    'slack_routings'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl,
      tbl
    );
  END LOOP;
END
$$;

-- ----------------------------------------------------------------------------
-- 7. Non-Recursive RLS Security Helper Functions (SECURITY DEFINER)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_workspace_member(target_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = target_workspace_id
      AND wm.user_id = auth.uid()
      AND wm.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_workspace_role(
  target_workspace_id uuid,
  allowed_roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = target_workspace_id
      AND wm.user_id = auth.uid()
      AND wm.status = 'active'
      AND wm.role = ANY(allowed_roles)
  );
$$;

REVOKE ALL ON FUNCTION public.is_workspace_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_workspace_member(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.has_workspace_role(uuid, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_workspace_role(uuid, text[]) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 8. pgvector Semantic Search RPC (Tenant-Isolated)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.match_document_chunks(
  query_embedding vector(1536),
  target_workspace_id uuid,
  match_threshold float DEFAULT 0.72,
  match_count int DEFAULT 4,
  filter_source_ids uuid[] DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  source_id uuid,
  source_name text,
  source_type text,
  chunk_index integer,
  content text,
  metadata jsonb,
  similarity float
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF auth.role() <> 'service_role'
     AND NOT public.is_workspace_member(target_workspace_id) THEN
    RAISE EXCEPTION 'Access denied for workspace %', target_workspace_id
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    dc.id,
    dc.source_id,
    ks.name AS source_name,
    ks.source_type,
    dc.chunk_index,
    dc.content,
    dc.metadata,
    (1 - (dc.embedding <=> query_embedding))::float AS similarity
  FROM public.document_chunks dc
  INNER JOIN public.knowledge_sources ks
    ON ks.id = dc.source_id
  WHERE dc.workspace_id = target_workspace_id
    AND ks.workspace_id = target_workspace_id
    AND ks.sync_status = 'indexed'
    AND dc.embedding IS NOT NULL
    AND (filter_source_ids IS NULL OR dc.source_id = ANY(filter_source_ids))
    AND (1 - (dc.embedding <=> query_embedding)) >= match_threshold
  ORDER BY dc.embedding <=> query_embedding ASC
  LIMIT GREATEST(1, LEAST(match_count, 50));
END;
$$;

REVOKE ALL ON FUNCTION public.match_document_chunks(vector, uuid, float, int, uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.match_document_chunks(vector, uuid, float, int, uuid[]) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 9. Performance & Vector Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_workspace_members_workspace_user
  ON public.workspace_members (workspace_id, user_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_user_id
  ON public.workspace_members (user_id);

CREATE INDEX IF NOT EXISTS idx_billing_invoices_workspace_date
  ON public.billing_invoices (workspace_id, billing_date DESC);

CREATE INDEX IF NOT EXISTS idx_workspace_api_keys_workspace
  ON public.workspace_api_keys (workspace_id)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_contacts_leads_workspace_stage_score
  ON public.contacts_leads (workspace_id, deal_stage, lead_score DESC);
CREATE INDEX IF NOT EXISTS idx_contacts_leads_workspace_owner
  ON public.contacts_leads (workspace_id, owner_id);

CREATE INDEX IF NOT EXISTS idx_deals_workspace_stage_pos
  ON public.deals (workspace_id, stage, position);
CREATE INDEX IF NOT EXISTS idx_deals_contact_id
  ON public.deals (contact_id);

CREATE INDEX IF NOT EXISTS idx_conversations_workspace_status_last
  ON public.conversations (workspace_id, status, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_contact_id
  ON public.conversations (contact_id);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON public.messages (conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_messages_workspace_id
  ON public.messages (workspace_id);

CREATE INDEX IF NOT EXISTS idx_tasks_workspace_status_due
  ON public.tasks (workspace_id, status, priority, due_at);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to
  ON public.tasks (assigned_to);

CREATE INDEX IF NOT EXISTS idx_knowledge_sources_workspace_status
  ON public.knowledge_sources (workspace_id, sync_status);

CREATE INDEX IF NOT EXISTS idx_document_chunks_workspace_source
  ON public.document_chunks (workspace_id, source_id);

CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding_hnsw
  ON public.document_chunks
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

CREATE INDEX IF NOT EXISTS idx_n8n_workflows_workspace_active
  ON public.n8n_workflows (workspace_id, is_active);

CREATE INDEX IF NOT EXISTS idx_n8n_execution_logs_workspace_wf_time
  ON public.n8n_execution_logs (workspace_id, workflow_id, executed_at DESC);

CREATE INDEX IF NOT EXISTS idx_slack_routings_workspace_active
  ON public.slack_routings (workspace_id, is_active);

-- ----------------------------------------------------------------------------
-- 10. Row-Level Security (RLS) Enablement & Policies
-- ----------------------------------------------------------------------------
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.n8n_workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.n8n_execution_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slack_routings ENABLE ROW LEVEL SECURITY;

-- workspaces
DROP POLICY IF EXISTS "workspaces_select_member" ON public.workspaces;
CREATE POLICY "workspaces_select_member" ON public.workspaces
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(id));

DROP POLICY IF EXISTS "workspaces_insert_authenticated" ON public.workspaces;
CREATE POLICY "workspaces_insert_authenticated" ON public.workspaces
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "workspaces_update_admin" ON public.workspaces;
CREATE POLICY "workspaces_update_admin" ON public.workspaces
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(id, ARRAY['super_admin', 'team_admin']))
  WITH CHECK (public.has_workspace_role(id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "workspaces_delete_super_admin" ON public.workspaces;
CREATE POLICY "workspaces_delete_super_admin" ON public.workspaces
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(id, ARRAY['super_admin']));

-- workspace_members
DROP POLICY IF EXISTS "workspace_members_select_member" ON public.workspace_members;
CREATE POLICY "workspace_members_select_member" ON public.workspace_members
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id) OR user_id = auth.uid());

DROP POLICY IF EXISTS "workspace_members_insert_admin" ON public.workspace_members;
CREATE POLICY "workspace_members_insert_admin" ON public.workspace_members
  FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "workspace_members_update_admin" ON public.workspace_members;
CREATE POLICY "workspace_members_update_admin" ON public.workspace_members
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "workspace_members_delete_admin" ON public.workspace_members;
CREATE POLICY "workspace_members_delete_admin" ON public.workspace_members
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

-- billing_subscriptions (Admin only)
DROP POLICY IF EXISTS "billing_subscriptions_select_admin" ON public.billing_subscriptions;
CREATE POLICY "billing_subscriptions_select_admin" ON public.billing_subscriptions
  FOR SELECT TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "billing_subscriptions_insert_admin" ON public.billing_subscriptions;
CREATE POLICY "billing_subscriptions_insert_admin" ON public.billing_subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "billing_subscriptions_update_admin" ON public.billing_subscriptions;
CREATE POLICY "billing_subscriptions_update_admin" ON public.billing_subscriptions
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "billing_subscriptions_delete_super_admin" ON public.billing_subscriptions;
CREATE POLICY "billing_subscriptions_delete_super_admin" ON public.billing_subscriptions
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin']));

-- billing_invoices (Admin only)
DROP POLICY IF EXISTS "billing_invoices_select_admin" ON public.billing_invoices;
CREATE POLICY "billing_invoices_select_admin" ON public.billing_invoices
  FOR SELECT TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "billing_invoices_insert_admin" ON public.billing_invoices;
CREATE POLICY "billing_invoices_insert_admin" ON public.billing_invoices
  FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "billing_invoices_update_admin" ON public.billing_invoices;
CREATE POLICY "billing_invoices_update_admin" ON public.billing_invoices
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "billing_invoices_delete_super_admin" ON public.billing_invoices;
CREATE POLICY "billing_invoices_delete_super_admin" ON public.billing_invoices
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin']));

-- workspace_api_keys (Admin only)
DROP POLICY IF EXISTS "workspace_api_keys_select_admin" ON public.workspace_api_keys;
CREATE POLICY "workspace_api_keys_select_admin" ON public.workspace_api_keys
  FOR SELECT TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "workspace_api_keys_insert_admin" ON public.workspace_api_keys;
CREATE POLICY "workspace_api_keys_insert_admin" ON public.workspace_api_keys
  FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "workspace_api_keys_update_admin" ON public.workspace_api_keys;
CREATE POLICY "workspace_api_keys_update_admin" ON public.workspace_api_keys
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "workspace_api_keys_delete_admin" ON public.workspace_api_keys;
CREATE POLICY "workspace_api_keys_delete_admin" ON public.workspace_api_keys
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

-- workspace_secrets (Strict Admin only)
DROP POLICY IF EXISTS "workspace_secrets_select_admin" ON public.workspace_secrets;
CREATE POLICY "workspace_secrets_select_admin" ON public.workspace_secrets
  FOR SELECT TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "workspace_secrets_insert_admin" ON public.workspace_secrets;
CREATE POLICY "workspace_secrets_insert_admin" ON public.workspace_secrets
  FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "workspace_secrets_update_admin" ON public.workspace_secrets;
CREATE POLICY "workspace_secrets_update_admin" ON public.workspace_secrets
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

DROP POLICY IF EXISTS "workspace_secrets_delete_super_admin" ON public.workspace_secrets;
CREATE POLICY "workspace_secrets_delete_super_admin" ON public.workspace_secrets
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin']));

-- contacts_leads
DROP POLICY IF EXISTS "contacts_leads_select_member" ON public.contacts_leads;
CREATE POLICY "contacts_leads_select_member" ON public.contacts_leads
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "contacts_leads_insert_member" ON public.contacts_leads;
CREATE POLICY "contacts_leads_insert_member" ON public.contacts_leads
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "contacts_leads_update_member" ON public.contacts_leads;
CREATE POLICY "contacts_leads_update_member" ON public.contacts_leads
  FOR UPDATE TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "contacts_leads_delete_manager" ON public.contacts_leads;
CREATE POLICY "contacts_leads_delete_manager" ON public.contacts_leads
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'sales_manager']));

-- deals
DROP POLICY IF EXISTS "deals_select_member" ON public.deals;
CREATE POLICY "deals_select_member" ON public.deals
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "deals_insert_member" ON public.deals;
CREATE POLICY "deals_insert_member" ON public.deals
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "deals_update_member" ON public.deals;
CREATE POLICY "deals_update_member" ON public.deals
  FOR UPDATE TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "deals_delete_manager" ON public.deals;
CREATE POLICY "deals_delete_manager" ON public.deals
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'sales_manager']));

-- conversations
DROP POLICY IF EXISTS "conversations_select_member" ON public.conversations;
CREATE POLICY "conversations_select_member" ON public.conversations
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "conversations_insert_member" ON public.conversations;
CREATE POLICY "conversations_insert_member" ON public.conversations
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "conversations_update_member" ON public.conversations;
CREATE POLICY "conversations_update_member" ON public.conversations
  FOR UPDATE TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "conversations_delete_admin" ON public.conversations;
CREATE POLICY "conversations_delete_admin" ON public.conversations
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

-- messages
DROP POLICY IF EXISTS "messages_select_member" ON public.messages;
CREATE POLICY "messages_select_member" ON public.messages
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "messages_insert_member" ON public.messages;
CREATE POLICY "messages_insert_member" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "messages_update_member" ON public.messages;
CREATE POLICY "messages_update_member" ON public.messages
  FOR UPDATE TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "messages_delete_admin" ON public.messages;
CREATE POLICY "messages_delete_admin" ON public.messages
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

-- tasks
DROP POLICY IF EXISTS "tasks_select_member" ON public.tasks;
CREATE POLICY "tasks_select_member" ON public.tasks
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "tasks_insert_member" ON public.tasks;
CREATE POLICY "tasks_insert_member" ON public.tasks
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "tasks_update_member" ON public.tasks;
CREATE POLICY "tasks_update_member" ON public.tasks
  FOR UPDATE TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "tasks_delete_member" ON public.tasks;
CREATE POLICY "tasks_delete_member" ON public.tasks
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id));

-- knowledge_sources
DROP POLICY IF EXISTS "knowledge_sources_select_member" ON public.knowledge_sources;
CREATE POLICY "knowledge_sources_select_member" ON public.knowledge_sources
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "knowledge_sources_insert_ai_admin" ON public.knowledge_sources;
CREATE POLICY "knowledge_sources_insert_ai_admin" ON public.knowledge_sources
  FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

DROP POLICY IF EXISTS "knowledge_sources_update_ai_admin" ON public.knowledge_sources;
CREATE POLICY "knowledge_sources_update_ai_admin" ON public.knowledge_sources
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

DROP POLICY IF EXISTS "knowledge_sources_delete_ai_admin" ON public.knowledge_sources;
CREATE POLICY "knowledge_sources_delete_ai_admin" ON public.knowledge_sources
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

-- document_chunks
DROP POLICY IF EXISTS "document_chunks_select_member" ON public.document_chunks;
CREATE POLICY "document_chunks_select_member" ON public.document_chunks
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "document_chunks_insert_ai_admin" ON public.document_chunks;
CREATE POLICY "document_chunks_insert_ai_admin" ON public.document_chunks
  FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

DROP POLICY IF EXISTS "document_chunks_update_ai_admin" ON public.document_chunks;
CREATE POLICY "document_chunks_update_ai_admin" ON public.document_chunks
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

DROP POLICY IF EXISTS "document_chunks_delete_ai_admin" ON public.document_chunks;
CREATE POLICY "document_chunks_delete_ai_admin" ON public.document_chunks
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

-- agent_configs
DROP POLICY IF EXISTS "agent_configs_select_member" ON public.agent_configs;
CREATE POLICY "agent_configs_select_member" ON public.agent_configs
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "agent_configs_insert_ai_admin" ON public.agent_configs;
CREATE POLICY "agent_configs_insert_ai_admin" ON public.agent_configs
  FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

DROP POLICY IF EXISTS "agent_configs_update_ai_admin" ON public.agent_configs;
CREATE POLICY "agent_configs_update_ai_admin" ON public.agent_configs
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

DROP POLICY IF EXISTS "agent_configs_delete_admin" ON public.agent_configs;
CREATE POLICY "agent_configs_delete_admin" ON public.agent_configs
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

-- n8n_workflows
DROP POLICY IF EXISTS "n8n_workflows_select_member" ON public.n8n_workflows;
CREATE POLICY "n8n_workflows_select_member" ON public.n8n_workflows
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "n8n_workflows_insert_ai_admin" ON public.n8n_workflows;
CREATE POLICY "n8n_workflows_insert_ai_admin" ON public.n8n_workflows
  FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

DROP POLICY IF EXISTS "n8n_workflows_update_ai_admin" ON public.n8n_workflows;
CREATE POLICY "n8n_workflows_update_ai_admin" ON public.n8n_workflows
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

DROP POLICY IF EXISTS "n8n_workflows_delete_ai_admin" ON public.n8n_workflows;
CREATE POLICY "n8n_workflows_delete_ai_admin" ON public.n8n_workflows
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

-- n8n_execution_logs
DROP POLICY IF EXISTS "n8n_execution_logs_select_member" ON public.n8n_execution_logs;
CREATE POLICY "n8n_execution_logs_select_member" ON public.n8n_execution_logs
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "n8n_execution_logs_insert_ai_admin" ON public.n8n_execution_logs;
CREATE POLICY "n8n_execution_logs_insert_ai_admin" ON public.n8n_execution_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

DROP POLICY IF EXISTS "n8n_execution_logs_update_ai_admin" ON public.n8n_execution_logs;
CREATE POLICY "n8n_execution_logs_update_ai_admin" ON public.n8n_execution_logs
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

DROP POLICY IF EXISTS "n8n_execution_logs_delete_admin" ON public.n8n_execution_logs;
CREATE POLICY "n8n_execution_logs_delete_admin" ON public.n8n_execution_logs
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin']));

-- slack_routings
DROP POLICY IF EXISTS "slack_routings_select_member" ON public.slack_routings;
CREATE POLICY "slack_routings_select_member" ON public.slack_routings
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "slack_routings_insert_ai_admin" ON public.slack_routings;
CREATE POLICY "slack_routings_insert_ai_admin" ON public.slack_routings
  FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

DROP POLICY IF EXISTS "slack_routings_update_ai_admin" ON public.slack_routings;
CREATE POLICY "slack_routings_update_ai_admin" ON public.slack_routings
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));

DROP POLICY IF EXISTS "slack_routings_delete_ai_admin" ON public.slack_routings;
CREATE POLICY "slack_routings_delete_ai_admin" ON public.slack_routings
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['super_admin', 'team_admin', 'ai_engineer']));
