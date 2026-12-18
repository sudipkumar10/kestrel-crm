-- ============================================================================
-- Kestrel CRM: Enterprise 24/7 AI Sales & Support SaaS CRM
-- Seed Script: Local Development & Staging Sample Data (Idempotent)
-- Aligns with frontend mock dataset (Northstar Revenue Ops & EMEA Commercial)
-- ============================================================================

BEGIN;
SET LOCAL search_path TO public, extensions;

-- ----------------------------------------------------------------------------
-- 1. Workspaces
-- ----------------------------------------------------------------------------
INSERT INTO public.workspaces (
  id,
  name,
  slug,
  industry,
  timezone,
  default_tone,
  theme_preference,
  auto_sync_urls_daily,
  require_2fa,
  session_timeout_minutes,
  pii_redaction_enabled,
  auto_crm_sync_enabled,
  default_currency,
  business_hours,
  data_retention_days
)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'Northstar Revenue Ops',
    'northstar-revops',
    'B2B SaaS & Enterprise Cloud',
    'America/Los_Angeles (UTC-08:00)',
    'Consultative & Executive',
    'light',
    true,
    true,
    60,
    true,
    true,
    'USD ($)',
    'Mon–Fri · 08:00–18:00 PT (AI Active 24/7)',
    365
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Kestrel EMEA Commercial',
    'kestrel-emea-commercial',
    'Enterprise Logistics & Cloud',
    'Europe/Berlin (UTC+01:00)',
    'Direct & Technical',
    'light',
    true,
    true,
    60,
    true,
    true,
    'EUR (€)',
    'Mon–Fri · 08:00–18:00 CET (AI Active 24/7)',
    365
  )
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  industry = EXCLUDED.industry,
  timezone = EXCLUDED.timezone,
  default_tone = EXCLUDED.default_tone;

-- ----------------------------------------------------------------------------
-- 2. Workspace Members (Team & Roles)
-- Note: user_id is NULL until matched with auth.users upon OAuth/SSO login.
-- ----------------------------------------------------------------------------
INSERT INTO public.workspace_members (
  id,
  workspace_id,
  user_id,
  full_name,
  email,
  department,
  role,
  status,
  module_access,
  last_active_at
)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111101',
    NULL,
    'Marcus Vance',
    'marcus.vance@kestrelcrm.io',
    'Revenue Operations',
    'super_admin',
    'active',
    ARRAY['CRM', 'Knowledge Base', 'Slack', 'n8n Workflows', 'Analytics', 'Admin & Billing']::text[],
    now() - interval '2 minutes'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111101',
    NULL,
    'Claire Donovan',
    'claire.donovan@kestrelcrm.io',
    'Enterprise Sales',
    'sales_manager',
    'active',
    ARRAY['CRM', 'Slack', 'Analytics']::text[],
    now() - interval '8 minutes'
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111101',
    NULL,
    'Tariq Al-Mansoor',
    'tariq@kestrelcrm.io',
    'AI Systems & Ops',
    'ai_engineer',
    'active',
    ARRAY['Knowledge Base', 'n8n Workflows', 'Slack', 'Analytics']::text[],
    now() - interval '24 minutes'
  ),
  (
    '22222222-2222-4222-8222-222222222204',
    '11111111-1111-4111-8111-111111111101',
    NULL,
    'Julia Lindstrom',
    'julia.lindstrom@kestrelcrm.io',
    'Customer Experience',
    'support_agent',
    'active',
    ARRAY['CRM', 'Knowledge Base', 'Slack']::text[],
    now() - interval '14 minutes'
  ),
  (
    '22222222-2222-4222-8222-222222222205',
    '11111111-1111-4111-8111-111111111101',
    NULL,
    'Hannah Mercer',
    'hannah.mercer@kestrelcrm.io',
    'Operations & Enablement',
    'team_admin',
    'active',
    ARRAY['CRM', 'Knowledge Base', 'Slack', 'Admin & Billing']::text[],
    now() - interval '1 hour'
  ),
  (
    '22222222-2222-4222-8222-222222222206',
    '11111111-1111-4111-8111-111111111101',
    NULL,
    'Devon Brooks',
    'devon.brooks@kestrelcrm.io',
    'Mid-Market Sales',
    'sales_manager',
    'pending',
    ARRAY['CRM', 'Slack']::text[],
    NULL
  ),
  (
    '22222222-2222-4222-8222-222222222207',
    '11111111-1111-4111-8111-111111111101',
    NULL,
    'Sora Takahashi',
    'sora.takahashi@kestrelcrm.io',
    'Technical Support',
    'support_agent',
    'invited',
    ARRAY['CRM', 'Knowledge Base']::text[],
    NULL
  )
ON CONFLICT (id) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  role = EXCLUDED.role,
  status = EXCLUDED.status,
  module_access = EXCLUDED.module_access;

-- ----------------------------------------------------------------------------
-- 3. Billing Subscriptions & Invoices
-- ----------------------------------------------------------------------------
INSERT INTO public.billing_subscriptions (
  id,
  workspace_id,
  plan_tier,
  billing_cycle,
  monthly_price_usd,
  ai_queries_used,
  ai_queries_limit,
  vector_chunks_used,
  vector_chunks_limit,
  slack_seats_used,
  slack_seats_limit,
  n8n_executions_used,
  n8n_executions_limit,
  team_seats_limit,
  card_brand,
  card_last4,
  card_expiry,
  billing_email,
  renewal_date
)
VALUES (
  '33333333-3333-4333-8333-333333333301',
  '11111111-1111-4111-8111-111111111101',
  'enterprise_pro',
  'annual',
  299,
  32840,
  50000,
  42850,
  100000,
  8,
  15,
  28490,
  100000,
  15,
  'Visa',
  '4242',
  '09/28',
  'ap-invoices@northstar.io',
  '2027-01-01'
)
ON CONFLICT (workspace_id) DO UPDATE SET
  plan_tier = EXCLUDED.plan_tier,
  billing_cycle = EXCLUDED.billing_cycle,
  monthly_price_usd = EXCLUDED.monthly_price_usd,
  ai_queries_used = EXCLUDED.ai_queries_used,
  vector_chunks_used = EXCLUDED.vector_chunks_used,
  slack_seats_used = EXCLUDED.slack_seats_used,
  n8n_executions_used = EXCLUDED.n8n_executions_used;

INSERT INTO public.billing_invoices (
  id,
  workspace_id,
  subscription_id,
  invoice_number,
  billing_date,
  description,
  amount_usd,
  status
)
VALUES
  (
    '33333333-3333-4333-8333-333333333401',
    '11111111-1111-4111-8111-111111111101',
    '33333333-3333-4333-8333-333333333301',
    'INV-2026-12',
    '2026-12-01',
    'Enterprise Pro Plan — Annual Seat & AI Quota',
    299,
    'paid'
  ),
  (
    '33333333-3333-4333-8333-333333333402',
    '11111111-1111-4111-8111-111111111101',
    '33333333-3333-4333-8333-333333333301',
    'INV-2026-11',
    '2026-11-01',
    'Enterprise Pro Plan — Annual Seat & AI Quota',
    299,
    'paid'
  ),
  (
    '33333333-3333-4333-8333-333333333403',
    '11111111-1111-4111-8111-111111111101',
    '33333333-3333-4333-8333-333333333301',
    'INV-2026-10',
    '2026-10-01',
    'Enterprise Pro Plan — Annual Seat & AI Quota',
    299,
    'paid'
  ),
  (
    '33333333-3333-4333-8333-333333333404',
    '11111111-1111-4111-8111-111111111101',
    '33333333-3333-4333-8333-333333333301',
    'INV-2026-09',
    '2026-09-01',
    'Enterprise Pro Plan — Annual Seat & AI Quota',
    299,
    'paid'
  ),
  (
    '33333333-3333-4333-8333-333333333405',
    '11111111-1111-4111-8111-111111111101',
    '33333333-3333-4333-8333-333333333301',
    'INV-2026-08',
    '2026-08-01',
    'Growth Plan — Monthly Commitment',
    179,
    'paid'
  )
ON CONFLICT (workspace_id, invoice_number) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. API Keys (Hashed Digests Only) & Workspace Secrets Placeholder
-- ----------------------------------------------------------------------------
INSERT INTO public.workspace_api_keys (
  id,
  workspace_id,
  name,
  key_prefix,
  key_hash,
  scope,
  last_used_at
)
VALUES
  (
    '44444444-4444-4444-8444-444444444401',
    '11111111-1111-4111-8111-111111111101',
    'Production CRM & n8n Orchestrator',
    'ksl_live_9f4a',
    encode(digest('seed-placeholder-key-1', 'sha256'), 'hex'),
    'read_write',
    now() - interval '2 minutes'
  ),
  (
    '44444444-4444-4444-8444-444444444402',
    '11111111-1111-4111-8111-111111111101',
    'Website Knowledge Crawler Webhook',
    'ksl_hook_4c12',
    encode(digest('seed-placeholder-key-2', 'sha256'), 'hex'),
    'webhook_ingestion',
    now() - interval '18 minutes'
  ),
  (
    '44444444-4444-4444-8444-444444444403',
    '11111111-1111-4111-8111-111111111101',
    'RevOps BI Warehouse Export',
    'ksl_ro_7e88',
    encode(digest('seed-placeholder-key-3', 'sha256'), 'hex'),
    'read_only',
    now() - interval '1 day'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.workspace_secrets (
  id,
  workspace_id,
  llm_provider,
  default_model,
  n8n_base_url,
  n8n_ingestion_webhook_url,
  n8n_chat_webhook_url,
  n8n_resync_webhook_url
)
VALUES (
  '44444444-4444-4444-8444-444444444501',
  '11111111-1111-4111-8111-111111111101',
  'openai',
  'gpt-4o-mini',
  'https://n8n.kestrelcrm.io',
  'https://n8n.kestrelcrm.io/webhook/knowledge-ingest',
  'https://n8n.kestrelcrm.io/webhook/support-rag-triage',
  'https://n8n.kestrelcrm.io/webhook/knowledge-resync'
)
ON CONFLICT (workspace_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 5. Contacts & Leads
-- ----------------------------------------------------------------------------
INSERT INTO public.contacts_leads (
  id,
  workspace_id,
  owner_id,
  full_name,
  title,
  company,
  niche,
  email,
  phone,
  channel,
  lead_score,
  deal_stage,
  estimated_value,
  ai_status,
  handoff_status,
  ai_action,
  slack_channel,
  ai_summary,
  notes,
  last_activity_at
)
VALUES
  (
    '55555555-5555-4555-8555-555555555501',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222201',
    'Elena Rostova',
    'VP of Revenue Operations',
    'Northstar Logistics',
    'Logistics & Freight',
    'e.rostova@northstarlogistics.io',
    '+1 (415) 890-3341',
    'web',
    94,
    'negotiation',
    148000.00,
    'Booked Meeting',
    'Qualified',
    'Booked 50-seat Okta SCIM demo with AE',
    '#enterprise-inbound',
    'Confirmed 50-seat Enterprise bundle interest, validated Okta SCIM 2.0 provisioning via Admin & Identity Docs, and scheduled AE review.',
    '[{"id":"nt-101-1","author":"Marcus Vance","timestamp":"Today, 11:30 AM","body":"Elena requested final multi-year pricing schedule with Okta SCIM bundle discount included."}]'::jsonb,
    now() - interval '14 minutes'
  ),
  (
    '55555555-5555-4555-8555-555555555502',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222202',
    'David Chen',
    'Head of Customer Experience',
    'Bramwell Health',
    'Healthcare Tech',
    'david.chen@bramwellhealth.com',
    '+1 (617) 442-1904',
    'slack',
    89,
    'proposal_sent',
    96000.00,
    'Escalated to Human',
    'Escalated',
    'Escalated MSA Clause 8.4 legal redline to Slack',
    '#deal-escalations',
    'Answered HIPAA BAA and zero-data-retention questions using Compliance Whitepaper; triggered legal escalation on custom MSA Clause 8.4 redline.',
    '[{"id":"nt-102-1","author":"Claire Donovan","timestamp":"Today, 10:25 AM","body":"Legal team reviewing EU-US Data Privacy Framework addendum for Clause 8.4."}]'::jsonb,
    now() - interval '38 minutes'
  ),
  (
    '55555555-5555-4555-8555-555555555503',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222201',
    'Priya Nair',
    'Chief Information Officer',
    'Cinder Cloud Systems',
    'Cloud Infrastructure',
    'priya@cindercloud.dev',
    '+1 (206) 719-8820',
    'email',
    92,
    'qualified',
    185000.00,
    'AI Qualifying',
    'Qualified',
    'Validated 60k/hr webhook ceiling & routed to SE',
    '#enterprise-inbound',
    'Evaluated throughput for 12,000 events/hr webhook sync. Cited OpenAPI Webhook Spec and proposed architecture walkthrough.',
    '[]'::jsonb,
    now() - interval '1 hour'
  ),
  (
    '55555555-5555-4555-8555-555555555504',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222202',
    'Henrik Lindqvist',
    'Director of Commercial Ops',
    'Vantage Freight AB',
    'Logistics & Freight',
    'h.lindqvist@vantagefreight.se',
    '+46 8 501 294 10',
    'api',
    81,
    'proposal_sent',
    74000.00,
    'Booked Meeting',
    'Auto-Resolved',
    'Shared EU data residency attestation & pricing',
    '#enterprise-inbound',
    'Resolved GDPR & Frankfurt tenant hosting inquiry autonomously with Trust Center citations and sent commercial proposal summary.',
    '[]'::jsonb,
    now() - interval '3 hours'
  ),
  (
    '55555555-5555-4555-8555-555555555505',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222203',
    'Sophia Martinez',
    'Director of Inside Sales',
    'Alder & Co. Financial',
    'Financial Services',
    'smartinez@alderfinancial.com',
    '+1 (312) 604-7752',
    'web',
    76,
    'new_lead',
    52000.00,
    'AI Nurture',
    'In Progress',
    'Collecting SDR seat volume & HubSpot sync scope',
    '#support-triage',
    'Prospect exploring automated inbound qualification across 18 inside sales reps; completing BANT discovery.',
    '[]'::jsonb,
    now() - interval '5 hours'
  ),
  (
    '55555555-5555-4555-8555-555555555506',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222201',
    'Liam O''Connor',
    'VP of Engineering',
    'Sable Security',
    'Cybersecurity',
    'liam@sablesecurity.ai',
    '+1 (650) 318-9940',
    'slack',
    96,
    'closed_won',
    210000.00,
    'Resolved',
    'Auto-Resolved',
    'Configured sitemap exclusion & onboarding tasks',
    '#closed-won-alerts',
    'Closed Won enterprise account; AI Concierge handled initial developer security vetting and onboarding crawl configuration.',
    '[]'::jsonb,
    now() - interval '1 day'
  )
ON CONFLICT (id) DO UPDATE SET
  lead_score = EXCLUDED.lead_score,
  deal_stage = EXCLUDED.deal_stage,
  estimated_value = EXCLUDED.estimated_value;

-- ----------------------------------------------------------------------------
-- 6. Deals Pipeline
-- ----------------------------------------------------------------------------
INSERT INTO public.deals (
  id,
  workspace_id,
  contact_id,
  owner_id,
  title,
  company,
  niche,
  stage,
  value,
  win_probability,
  position,
  ai_assisted,
  notes,
  expected_close_date
)
VALUES
  (
    '66666666-6666-4666-8666-666666666601',
    '11111111-1111-4111-8111-111111111101',
    '55555555-5555-4555-8555-555555555505',
    '22222222-2222-4222-8222-222222222203',
    'Enterprise 24/7 Support Deflection',
    'Alder & Co. Financial',
    'Financial Services',
    'new_lead',
    52000.00,
    20,
    0,
    true,
    'Inbound web chat qualification captured 18 inside sales seats and HubSpot sync scope.',
    '2027-02-15'
  ),
  (
    '66666666-6666-4666-8666-666666666602',
    '11111111-1111-4111-8111-111111111101',
    '55555555-5555-4555-8555-555555555503',
    '22222222-2222-4222-8222-222222222201',
    'Multi-Region AI Lead Qualification',
    'Cinder Cloud Systems',
    'Cloud Infrastructure',
    'qualified',
    185000.00,
    45,
    0,
    true,
    'Technical vetting passed 60k/hr webhook burst ceiling; SE walkthrough pending.',
    '2027-01-30'
  ),
  (
    '66666666-6666-4666-8666-666666666603',
    '11111111-1111-4111-8111-111111111101',
    '55555555-5555-4555-8555-555555555502',
    '22222222-2222-4222-8222-222222222202',
    'HIPAA-Ready Patient Concierge AI',
    'Bramwell Health',
    'Healthcare Tech',
    'proposal_sent',
    96000.00,
    65,
    0,
    true,
    'Escalated from Slack Connect for MSA Clause 8.4 redline review.',
    '2027-01-18'
  ),
  (
    '66666666-6666-4666-8666-666666666604',
    '11111111-1111-4111-8111-111111111101',
    '55555555-5555-4555-8555-555555555504',
    '22222222-2222-4222-8222-222222222202',
    'Freight Dispatch & Customs Desk',
    'Vantage Freight AB',
    'Logistics & Freight',
    'proposal_sent',
    74000.00,
    60,
    1,
    true,
    'EU-Central hosting proposal delivered after Trust Center RAG verification.',
    '2027-01-22'
  ),
  (
    '66666666-6666-4666-8666-666666666605',
    '11111111-1111-4111-8111-111111111101',
    '55555555-5555-4555-8555-555555555501',
    '22222222-2222-4222-8222-222222222201',
    'Global Freight AI Sales Desk',
    'Northstar Logistics',
    'Logistics & Freight',
    'negotiation',
    148000.00,
    85,
    0,
    true,
    '50-seat Enterprise tier with Okta SCIM provisioning in final Order Form review.',
    '2026-12-29'
  ),
  (
    '66666666-6666-4666-8666-666666666606',
    '11111111-1111-4111-8111-111111111101',
    '55555555-5555-4555-8555-555555555506',
    '22222222-2222-4222-8222-222222222201',
    'Enterprise Security Portal AI',
    'Sable Security',
    'Cybersecurity',
    'closed_won',
    210000.00,
    100,
    0,
    true,
    'Signed annual Enterprise Scale agreement; onboarding kickoff underway.',
    '2026-12-10'
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. Knowledge Sources & pgvector Document Chunks
-- ----------------------------------------------------------------------------
INSERT INTO public.knowledge_sources (
  id,
  workspace_id,
  name,
  source_type,
  source_url,
  sync_status,
  auto_sync,
  sync_frequency,
  chunk_count,
  size_label,
  last_synced_at,
  error_message
)
VALUES
  (
    '77777777-7777-4777-8777-777777777701',
    '11111111-1111-4111-8111-111111111101',
    'Trust Center — Security Architecture',
    'website_url',
    'https://trust.kestrelcrm.io',
    'indexed',
    true,
    'Daily',
    418,
    '64 pages',
    now() - interval '35 minutes',
    NULL
  ),
  (
    '77777777-7777-4777-8777-777777777702',
    '11111111-1111-4111-8111-111111111101',
    'Enterprise Security & HIPAA Compliance Whitepaper.pdf',
    'pdf',
    '/uploads/compliance/hipaa-soc2-whitepaper-2026.pdf',
    'indexed',
    false,
    'Manual',
    186,
    '4.2 MB',
    now() - interval '1 day',
    NULL
  ),
  (
    '77777777-7777-4777-8777-777777777703',
    '11111111-1111-4111-8111-111111111101',
    'Admin & Identity Management Docs',
    'notion',
    'notion://revops/admin-sso-scim-guide',
    'indexed',
    true,
    'Hourly',
    312,
    '38 docs',
    now() - interval '15 minutes',
    NULL
  ),
  (
    '77777777-7777-4777-8777-777777777704',
    '11111111-1111-4111-8111-111111111101',
    '2026 Enterprise Pricing & Packaging Matrix.pdf',
    'pdf',
    '/uploads/sales/enterprise-pricing-q4.pdf',
    'syncing',
    false,
    'Manual',
    94,
    '1.8 MB',
    now() - interval '10 minutes',
    NULL
  ),
  (
    '77777777-7777-4777-8777-777777777705',
    '11111111-1111-4111-8111-111111111101',
    'Webhook & Event Streaming API Spec',
    'api',
    'https://api.kestrelcrm.io/openapi.json',
    'indexed',
    true,
    'Daily',
    540,
    '142 endpoints',
    now() - interval '3 hours',
    NULL
  ),
  (
    '77777777-7777-4777-8777-777777777706',
    '11111111-1111-4111-8111-111111111101',
    'Product Playbooks — Legacy Migration Notes',
    'notion',
    'notion://cs-ops/legacy-migration-runbook',
    'error',
    true,
    'Daily',
    0,
    'Token expired',
    now() - interval '12 hours',
    'Notion OAuth refresh token expired (401 Unauthorized)'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.document_chunks (
  id,
  workspace_id,
  source_id,
  chunk_index,
  content,
  metadata,
  embedding
)
VALUES
  (
    '77777777-7777-4777-8777-777777778001',
    '11111111-1111-4111-8111-111111111101',
    '77777777-7777-4777-8777-777777777701',
    0,
    'Kestrel CRM completes annual SOC 2 Type II audits covering Security, Availability, and Confidentiality. All vector embeddings and tenant transcripts are encrypted at rest via AES-256-GCM and in transit via TLS 1.3.',
    '{"section_tag":"SOC 2 & Encryption","tokens":184}'::jsonb,
    array_fill(0.025::real, ARRAY[1536])::vector(1536)
  ),
  (
    '77777777-7777-4777-8777-777777778002',
    '11111111-1111-4111-8111-111111111101',
    '77777777-7777-4777-8777-777777777702',
    0,
    'Zero-day data retention and dedicated tenant isolation are enforced on all Enterprise plans with an executed Business Associate Agreement (BAA). Customer prompts are never logged by third-party model providers.',
    '{"section_tag":"HIPAA BAA & ZDR","tokens":198}'::jsonb,
    array_fill(0.025::real, ARRAY[1536])::vector(1536)
  ),
  (
    '77777777-7777-4777-8777-777777778003',
    '11111111-1111-4111-8111-111111111101',
    '77777777-7777-4777-8777-777777777703',
    0,
    'Okta SCIM 2.0 provisioning maps IdP security groups directly to Kestrel workspace roles (Super Admin, Team Admin, Sales Manager, AI Engineer, Support Agent) alongside SAML 2.0 SSO.',
    '{"section_tag":"Okta SCIM 2.0","tokens":176}'::jsonb,
    array_fill(0.025::real, ARRAY[1536])::vector(1536)
  ),
  (
    '77777777-7777-4777-8777-777777778004',
    '11111111-1111-4111-8111-111111111101',
    '77777777-7777-4777-8777-777777777705',
    0,
    'Enterprise Webhook Gateway sustains 60,000 events/hour (1,000 req/min) per workspace with exponential backoff, HMAC-SHA256 signatures, and idempotency keys.',
    '{"section_tag":"Rate Limits","tokens":165}'::jsonb,
    array_fill(0.025::real, ARRAY[1536])::vector(1536)
  )
ON CONFLICT (source_id, chunk_index) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 8. Agent Config & Guardrails
-- ----------------------------------------------------------------------------
INSERT INTO public.agent_configs (
  id,
  workspace_id,
  agent_name,
  role_title,
  tone,
  llm_model,
  greeting_message,
  system_prompt,
  temperature,
  top_k,
  confidence_threshold,
  selected_source_ids,
  require_citations,
  strict_fallback,
  escalate_on_trigger,
  slack_alert_channel,
  sync_qualified_leads,
  escalation_rules
)
VALUES (
  '88888888-8888-4888-8888-888888888801',
  '11111111-1111-4111-8111-111111111101',
  'Kestrel Concierge',
  '24/7 Revenue & Technical Support Specialist',
  'Consultative & Executive',
  'gpt-4o-mini',
  'Hello! I can help with product architecture, enterprise security documentation, pricing tiers, or connecting you directly with an account executive.',
  'You are Kestrel Concierge, an enterprise sales and support assistant. Ground every technical, security, and pricing claim strictly in retrieved knowledge chunks and cite the source title. Never fabricate SLA guarantees or custom legal terms.',
  0.20,
  4,
  0.72,
  ARRAY[
    '77777777-7777-4777-8777-777777777701'::uuid,
    '77777777-7777-4777-8777-777777777702'::uuid,
    '77777777-7777-4777-8777-777777777703'::uuid,
    '77777777-7777-4777-8777-777777777705'::uuid
  ],
  true,
  true,
  true,
  '#sales-escalations',
  true,
  '[
    {"id":"esc-1","name":"Custom Legal / MSA Redline","condition":"Intent matches contract redlines, custom DPA, or liability cap changes","targetChannel":"#sales-escalations","enabled":true},
    {"id":"esc-2","name":"Low Retrieval Confidence (< 0.72)","condition":"Top-K semantic similarity score falls below 0.72 across 2 turns","targetChannel":"#support-triage","enabled":true},
    {"id":"esc-3","name":"High-Value Lead Detected (>= $100k)","condition":"Company headcount > 500 or stated annual budget >= $100,000","targetChannel":"#enterprise-inbound","enabled":true}
  ]'::jsonb
)
ON CONFLICT (workspace_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 9. Conversations & Messages
-- ----------------------------------------------------------------------------
INSERT INTO public.conversations (
  id,
  workspace_id,
  contact_id,
  channel,
  status,
  ai_paused,
  confidence_score,
  intent,
  assigned_to,
  slack_channel,
  escalation_trigger,
  unread,
  last_message_at
)
VALUES
  (
    '99999999-9999-4999-8999-999999999901',
    '11111111-1111-4111-8111-111111111101',
    '55555555-5555-4555-8555-555555555502',
    'slack',
    'escalated_slack',
    true,
    0.780,
    'SOC2 & HIPAA BAA Compliance Inquiry',
    '22222222-2222-4222-8222-222222222202',
    '#deal-escalations',
    'Custom MSA Clause 8.4 redline detected',
    true,
    now() - interval '38 minutes'
  ),
  (
    '99999999-9999-4999-8999-999999999902',
    '11111111-1111-4111-8111-111111111101',
    '55555555-5555-4555-8555-555555555501',
    'web',
    'ai_handled',
    false,
    0.960,
    'SSO Provisioning & Seat Pricing',
    '22222222-2222-4222-8222-222222222201',
    '#enterprise-inbound',
    'High-value enterprise lead >= $100k alert',
    true,
    now() - interval '14 minutes'
  ),
  (
    '99999999-9999-4999-8999-999999999903',
    '11111111-1111-4111-8111-111111111101',
    '55555555-5555-4555-8555-555555555503',
    'web',
    'pending_handoff',
    false,
    0.920,
    'API Throughput & Webhook Latency',
    '22222222-2222-4222-8222-222222222201',
    '#enterprise-inbound',
    'SE Architecture Walkthrough Requested',
    false,
    now() - interval '1 hour'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.messages (
  id,
  conversation_id,
  workspace_id,
  sender_role,
  sender_name,
  content_markdown,
  citations,
  metadata,
  created_at
)
VALUES
  (
    '99999999-9999-4999-8999-999999990001',
    '99999999-9999-4999-8999-999999999901',
    '11111111-1111-4111-8111-111111111101',
    'user',
    'David Chen',
    'Can your AI agent operate under a signed **HIPAA BAA** with zero third-party LLM training retention?',
    '[]'::jsonb,
    '{}'::jsonb,
    now() - interval '44 minutes'
  ),
  (
    '99999999-9999-4999-8999-999999990002',
    '99999999-9999-4999-8999-999999999901',
    '11111111-1111-4111-8111-111111111101',
    'ai_agent',
    'Kestrel Concierge',
    'Yes, our **Enterprise** tier includes a countersigned **HIPAA BAA**, **SOC 2 Type II** attestation, and zero-data-retention inference endpoints.',
    '[{"sourceId":"77777777-7777-4777-8777-777777777702","title":"Enterprise Security & HIPAA Compliance Whitepaper.pdf","sourceType":"pdf","excerpt":"Zero-day data retention and dedicated tenant isolation are enforced on all Enterprise plans with an executed BAA.","relevance":0.96}]'::jsonb,
    '{"confidence":0.94}'::jsonb,
    now() - interval '43 minutes'
  ),
  (
    '99999999-9999-4999-8999-999999990003',
    '99999999-9999-4999-8999-999999999902',
    '11111111-1111-4111-8111-111111111101',
    'user',
    'Elena Rostova',
    'Does the 50-seat Enterprise bundle support **Okta SCIM** provisioning and custom role-based permissions?',
    '[]'::jsonb,
    '{}'::jsonb,
    now() - interval '15 minutes'
  ),
  (
    '99999999-9999-4999-8999-999999990004',
    '99999999-9999-4999-8999-999999999902',
    '11111111-1111-4111-8111-111111111101',
    'ai_agent',
    'Kestrel Concierge',
    'Yes—**SAML 2.0 SSO** and automated **SCIM 2.0** directory sync for Okta, Microsoft Entra ID, and Google Workspace are included in Enterprise.',
    '[{"sourceId":"77777777-7777-4777-8777-777777777703","title":"Admin & Identity Management Docs","sourceType":"notion","excerpt":"Okta SCIM 2.0 provisioning maps IdP groups directly to Kestrel workspace roles.","relevance":0.97}]'::jsonb,
    '{"confidence":0.96,"eventBanner":"lead_captured"}'::jsonb,
    now() - interval '14 minutes'
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 10. Tasks
-- ----------------------------------------------------------------------------
INSERT INTO public.tasks (
  id,
  workspace_id,
  contact_id,
  deal_id,
  assigned_to,
  title,
  description,
  status,
  priority,
  task_type,
  is_ai_generated,
  due_at
)
VALUES
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01',
    '11111111-1111-4111-8111-111111111101',
    '55555555-5555-4555-8555-555555555502',
    '66666666-6666-4666-8666-666666666603',
    '22222222-2222-4222-8222-222222222202',
    'Send redlined MSA Clause 8.4 to Bramwell Health',
    'Follow up on AI escalation from Slack Connect thread.',
    'escalation_followup',
    'high',
    'Escalation Review',
    true,
    now() + interval '4 hours'
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02',
    '11111111-1111-4111-8111-111111111101',
    '55555555-5555-4555-8555-555555555501',
    '66666666-6666-4666-8666-666666666605',
    '22222222-2222-4222-8222-222222222201',
    'Prepare 50-seat Order Form with Okta SCIM add-on',
    'Elena confirmed technical sign-off during AI chat qualification.',
    'open',
    'high',
    'Proposal',
    true,
    now() + interval '6 hours'
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03',
    '11111111-1111-4111-8111-111111111101',
    '55555555-5555-4555-8555-555555555503',
    '66666666-6666-4666-8666-666666666602',
    '22222222-2222-4222-8222-222222222201',
    'Schedule Webhook Architecture Review with Priya Nair',
    'Discuss 12k/hr event volume and n8n retry queue setup.',
    'open',
    'medium',
    'Follow-up',
    true,
    now() + interval '1 day'
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa04',
    '11111111-1111-4111-8111-111111111101',
    '55555555-5555-4555-8555-555555555506',
    '66666666-6666-4666-8666-666666666606',
    '22222222-2222-4222-8222-222222222201',
    'Deliver Sable Security onboarding kickoff deck',
    'Review crawl exclusion rules and Slack escalation thresholds.',
    'completed',
    'low',
    'Onboarding',
    false,
    now() - interval '1 day'
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 11. n8n Workflows, Execution Logs & Slack Routings
-- ----------------------------------------------------------------------------
INSERT INTO public.n8n_workflows (
  id,
  workspace_id,
  name,
  description,
  trigger_type,
  trigger_label,
  steps_pipeline,
  webhook_url,
  is_active,
  run_count,
  success_rate_pct,
  avg_duration_ms,
  last_run_at
)
VALUES
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01',
    '11111111-1111-4111-8111-111111111101',
    'Qualify Inbound Lead & Enrich Clearbit',
    'Scores new AI-captured prospects using RAG product fit, enriches firmographics, and routes enterprise buyers to Slack.',
    'webhook',
    'Webhook: Contact Created (AI Chat)',
    '["Webhook: New Lead","RAG Query: Vector DB","AI Qualification: LLM","CRM Sync","Slack Notify"]'::jsonb,
    'https://n8n.kestrelcrm.io/webhook/inbound-lead-qualify',
    true,
    642,
    99.40,
    318,
    now() - interval '14 minutes'
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02',
    '11111111-1111-4111-8111-111111111101',
    'Escalate Legal & Security Threads to Slack',
    'Detects custom MSA redlines, HIPAA BAA questions, or low-confidence turns and pages the assigned AE and Legal Ops.',
    'slack_event',
    'Slack Event: Confidence < 0.72 or Legal Intent',
    '["Slack Event: Risk Trigger","RAG Context Pack","Risk Classifier","Create Urgent Task","Slack Escalate"]'::jsonb,
    'https://n8n.kestrelcrm.io/webhook/legal-security-escalate',
    true,
    118,
    100.00,
    346,
    now() - interval '38 minutes'
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb03',
    '11111111-1111-4111-8111-111111111101',
    '24/7 Support Triage & Ticket Deflection',
    'Resolves tier-1 API, SSO, and onboarding questions autonomously against indexed Knowledge Base chunks.',
    'webhook',
    'Webhook: Support Widget Message',
    '["Webhook: Support Msg","Vector Search: Top-4","Grounded Answer","Thread Sync","Slack if <72%"]'::jsonb,
    'https://n8n.kestrelcrm.io/webhook/support-rag-triage',
    true,
    1480,
    98.90,
    294,
    now() - interval '4 minutes'
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb04',
    '11111111-1111-4111-8111-111111111101',
    'Daily AI Resolution & Knowledge Drift Digest',
    'Aggregates uncited queries, confidence dips, and autonomous resolution hours every morning for RevOps review.',
    'cron',
    'Cron (Daily 08:00 UTC)',
    '["Cron: 08:00 UTC","Aggregate Uncited Logs","Compute Deflection KPI","Post #daily-ai-reports"]'::jsonb,
    'https://n8n.kestrelcrm.io/webhook/daily-drift-digest',
    false,
    30,
    96.70,
    368,
    now() - interval '4 hours'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.n8n_execution_logs (
  id,
  workspace_id,
  workflow_id,
  status,
  trigger_source,
  duration_ms,
  request_payload,
  response_payload,
  error_message,
  executed_at
)
VALUES
  (
    'cccccccc-cccc-4ccc-8ccc-cccccccc0001',
    '11111111-1111-4111-8111-111111111101',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb03',
    'success',
    'Web Chat · Cinder Cloud Systems',
    288,
    '{"contact":"Priya Nair","query":"Webhook burst ceiling on Enterprise n8n connector"}'::jsonb,
    '{"ragChunksMatched":3,"topSimilarity":0.93,"deflected":true}'::jsonb,
    NULL,
    now() - interval '4 minutes'
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-cccccccc0002',
    '11111111-1111-4111-8111-111111111101',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01',
    'success',
    'Web Chat · Northstar Logistics',
    314,
    '{"contact":"Elena Rostova","company":"Northstar Logistics"}'::jsonb,
    '{"leadScore":94,"estimatedArrUsd":148000,"routedChannel":"#enterprise-inbound"}'::jsonb,
    NULL,
    now() - interval '14 minutes'
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-cccccccc0003',
    '11111111-1111-4111-8111-111111111101',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02',
    'warning',
    'Slack Connect · Bramwell Health',
    356,
    '{"contact":"David Chen","rule":"Custom MSA Clause 8.4 Redline"}'::jsonb,
    '{"escalatedTo":"#deal-escalations","aiPaused":true}'::jsonb,
    'Confidence 0.71 below 0.72 threshold; escalated to #deal-escalations with Urgent SLA.',
    now() - interval '38 minutes'
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-cccccccc0004',
    '11111111-1111-4111-8111-111111111101',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb03',
    'failed',
    'Notion Sync · Legacy Migration Notes',
    612,
    '{"sourceId":"77777777-7777-4777-8777-777777777706"}'::jsonb,
    '{"httpStatus":401,"fallbackApplied":true}'::jsonb,
    'Notion Knowledge Source OAuth token expired (401 Unauthorized).',
    now() - interval '3 hours'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.slack_routings (
  id,
  workspace_id,
  slack_channel,
  purpose,
  event_type,
  routing_rule,
  agent_behavior,
  messages_forwarded_30d,
  is_active
)
VALUES
  (
    'dddddddd-dddd-4ddd-8ddd-dddddddd0001',
    '11111111-1111-4111-8111-111111111101',
    '#sales-leads',
    'Inbound high-intent lead handoff & ARR win alerts',
    'Lead Score >= 85 or Closed Won',
    'Notify AE + attach AI qualification transcript & citations',
    'Keep AI active for scheduling; tag regional AE immediately',
    214,
    true
  ),
  (
    'dddddddd-dddd-4ddd-8ddd-dddddddd0002',
    '11111111-1111-4111-8111-111111111101',
    '#customer-support',
    'Real-time technical support triage & low-confidence handoffs',
    'Support Confidence < 0.72',
    'Round-robin to on-duty Support Specialist with RAG context',
    'Suggest draft reply in Slack thread before human takeover',
    142,
    true
  ),
  (
    'dddddddd-dddd-4ddd-8ddd-dddddddd0003',
    '11111111-1111-4111-8111-111111111101',
    '#escalation-alerts',
    'Legal MSA redlines, HIPAA BAA & security audit escalations',
    'Legal / Security Escalation Trigger',
    'Page Deal Owner & Legal Ops + create Urgent CRM task',
    'Pause AI auto-reply immediately until human resumes',
    68,
    true
  ),
  (
    'dddddddd-dddd-4ddd-8ddd-dddddddd0004',
    '11111111-1111-4111-8111-111111111101',
    '#daily-ai-reports',
    'Morning deflection summary, saved hours & knowledge drift',
    'Daily Cron Digest (08:00 UTC)',
    'Post executive KPI digest + top 5 uncited customer questions',
    'Read-only broadcast summary for RevOps & Knowledge Ops',
    30,
    true
  )
ON CONFLICT (workspace_id, slack_channel) DO NOTHING;

COMMIT;
