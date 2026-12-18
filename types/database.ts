export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type WorkspaceDefaultTone =
  | "Consultative & Executive"
  | "Direct & Technical"
  | "Warm & Conversational";

export type WorkspaceThemePreference = "light" | "dark" | "system";

export type WorkspaceMemberRole =
  | "super_admin"
  | "team_admin"
  | "sales_manager"
  | "ai_engineer"
  | "support_agent";

export type WorkspaceMemberStatus = "active" | "pending" | "invited";

export type BillingPlanTier = "starter" | "growth" | "enterprise_pro";
export type BillingCycle = "monthly" | "annual";
export type BillingInvoiceStatus = "paid" | "pending" | "void";

export type ApiKeyScope = "read_write" | "read_only" | "webhook_ingestion";
export type LlmProvider = "openai" | "anthropic" | "gemini";

export type CrmChannel = "slack" | "web" | "email" | "api";

export type CrmDealStage =
  | "new_lead"
  | "qualified"
  | "proposal_sent"
  | "negotiation"
  | "closed_won";

export type ConversationStatus =
  | "ai_handled"
  | "pending_handoff"
  | "escalated_slack"
  | "resolved";

export type MessageSenderRole =
  | "user"
  | "ai_agent"
  | "human_agent"
  | "system";

export type CrmTaskStatus = "open" | "completed" | "escalation_followup";
export type CrmTaskPriority = "low" | "medium" | "high";

export type KnowledgeSourceDbType =
  | "website_url"
  | "pdf"
  | "doc"
  | "notion"
  | "api";

export type KnowledgeSyncDbStatus = "indexed" | "syncing" | "error";
export type KnowledgeSyncFrequency = "Hourly" | "Daily" | "Manual";

export type N8nTriggerType = "webhook" | "slack_event" | "cron";
export type N8nExecutionStatus = "success" | "warning" | "failed";

export interface ContactNoteJson {
  id: string;
  author: string;
  timestamp: string;
  body: string;
}

export interface MessageCitationJson {
  sourceId: string;
  title: string;
  sourceType: string;
  excerpt: string;
  relevance: number;
}

export interface EscalationRuleJson {
  id: string;
  name: string;
  condition: string;
  targetChannel: string;
  enabled: boolean;
}

export interface Database {
  public: {
    Tables: {
      workspaces: {
        Row: {
          id: string;
          name: string;
          slug: string;
          industry: string;
          timezone: string;
          default_tone: WorkspaceDefaultTone;
          theme_preference: WorkspaceThemePreference;
          auto_sync_urls_daily: boolean;
          require_2fa: boolean;
          session_timeout_minutes: number;
          pii_redaction_enabled: boolean;
          auto_crm_sync_enabled: boolean;
          default_currency: string;
          business_hours: string;
          data_retention_days: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          industry?: string;
          timezone?: string;
          default_tone?: WorkspaceDefaultTone;
          theme_preference?: WorkspaceThemePreference;
          auto_sync_urls_daily?: boolean;
          require_2fa?: boolean;
          session_timeout_minutes?: number;
          pii_redaction_enabled?: boolean;
          auto_crm_sync_enabled?: boolean;
          default_currency?: string;
          business_hours?: string;
          data_retention_days?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          industry?: string;
          timezone?: string;
          default_tone?: WorkspaceDefaultTone;
          theme_preference?: WorkspaceThemePreference;
          auto_sync_urls_daily?: boolean;
          require_2fa?: boolean;
          session_timeout_minutes?: number;
          pii_redaction_enabled?: boolean;
          auto_crm_sync_enabled?: boolean;
          default_currency?: string;
          business_hours?: string;
          data_retention_days?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      workspace_members: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string | null;
          full_name: string;
          email: string;
          avatar_url: string | null;
          department: string;
          role: WorkspaceMemberRole;
          status: WorkspaceMemberStatus;
          module_access: string[];
          last_active_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          user_id?: string | null;
          full_name: string;
          email: string;
          avatar_url?: string | null;
          department?: string;
          role?: WorkspaceMemberRole;
          status?: WorkspaceMemberStatus;
          module_access?: string[];
          last_active_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          user_id?: string | null;
          full_name?: string;
          email?: string;
          avatar_url?: string | null;
          department?: string;
          role?: WorkspaceMemberRole;
          status?: WorkspaceMemberStatus;
          module_access?: string[];
          last_active_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          }
        ];
      };
      billing_subscriptions: {
        Row: {
          id: string;
          workspace_id: string;
          plan_tier: BillingPlanTier;
          billing_cycle: BillingCycle;
          monthly_price_usd: number;
          ai_queries_used: number;
          ai_queries_limit: number;
          vector_chunks_used: number;
          vector_chunks_limit: number;
          slack_seats_used: number;
          slack_seats_limit: number;
          n8n_executions_used: number;
          n8n_executions_limit: number;
          team_seats_limit: number;
          card_brand: string | null;
          card_last4: string | null;
          card_expiry: string | null;
          billing_email: string | null;
          renewal_date: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          plan_tier?: BillingPlanTier;
          billing_cycle?: BillingCycle;
          monthly_price_usd?: number;
          ai_queries_used?: number;
          ai_queries_limit?: number;
          vector_chunks_used?: number;
          vector_chunks_limit?: number;
          slack_seats_used?: number;
          slack_seats_limit?: number;
          n8n_executions_used?: number;
          n8n_executions_limit?: number;
          team_seats_limit?: number;
          card_brand?: string | null;
          card_last4?: string | null;
          card_expiry?: string | null;
          billing_email?: string | null;
          renewal_date?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          plan_tier?: BillingPlanTier;
          billing_cycle?: BillingCycle;
          monthly_price_usd?: number;
          ai_queries_used?: number;
          ai_queries_limit?: number;
          vector_chunks_used?: number;
          vector_chunks_limit?: number;
          slack_seats_used?: number;
          slack_seats_limit?: number;
          n8n_executions_used?: number;
          n8n_executions_limit?: number;
          team_seats_limit?: number;
          card_brand?: string | null;
          card_last4?: string | null;
          card_expiry?: string | null;
          billing_email?: string | null;
          renewal_date?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "billing_subscriptions_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: true;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          }
        ];
      };
      billing_invoices: {
        Row: {
          id: string;
          workspace_id: string;
          subscription_id: string | null;
          invoice_number: string;
          billing_date: string;
          description: string;
          amount_usd: number;
          status: BillingInvoiceStatus;
          pdf_storage_path: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          subscription_id?: string | null;
          invoice_number: string;
          billing_date: string;
          description: string;
          amount_usd: number;
          status?: BillingInvoiceStatus;
          pdf_storage_path?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          subscription_id?: string | null;
          invoice_number?: string;
          billing_date?: string;
          description?: string;
          amount_usd?: number;
          status?: BillingInvoiceStatus;
          pdf_storage_path?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "billing_invoices_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "billing_invoices_subscription_id_fkey";
            columns: ["subscription_id"];
            isOneToOne: false;
            referencedRelation: "billing_subscriptions";
            referencedColumns: ["id"];
          }
        ];
      };
      workspace_api_keys: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string | null;
          name: string;
          key_prefix: string;
          key_hash: string;
          scope: ApiKeyScope;
          revoked_at: string | null;
          last_used_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          created_by?: string | null;
          name: string;
          key_prefix: string;
          key_hash: string;
          scope?: ApiKeyScope;
          revoked_at?: string | null;
          last_used_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string | null;
          name?: string;
          key_prefix?: string;
          key_hash?: string;
          scope?: ApiKeyScope;
          revoked_at?: string | null;
          last_used_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_api_keys_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          }
        ];
      };
      workspace_secrets: {
        Row: {
          id: string;
          workspace_id: string;
          llm_provider: LlmProvider;
          default_model: string;
          byok_openai_key_ciphertext: string | null;
          byok_openai_key_last4: string | null;
          byok_anthropic_key_ciphertext: string | null;
          byok_anthropic_key_last4: string | null;
          n8n_base_url: string | null;
          n8n_ingestion_webhook_url: string | null;
          n8n_chat_webhook_url: string | null;
          n8n_resync_webhook_url: string | null;
          n8n_webhook_hmac_secret_ciphertext: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          llm_provider?: LlmProvider;
          default_model?: string;
          byok_openai_key_ciphertext?: string | null;
          byok_openai_key_last4?: string | null;
          byok_anthropic_key_ciphertext?: string | null;
          byok_anthropic_key_last4?: string | null;
          n8n_base_url?: string | null;
          n8n_ingestion_webhook_url?: string | null;
          n8n_chat_webhook_url?: string | null;
          n8n_resync_webhook_url?: string | null;
          n8n_webhook_hmac_secret_ciphertext?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          llm_provider?: LlmProvider;
          default_model?: string;
          byok_openai_key_ciphertext?: string | null;
          byok_openai_key_last4?: string | null;
          byok_anthropic_key_ciphertext?: string | null;
          byok_anthropic_key_last4?: string | null;
          n8n_base_url?: string | null;
          n8n_ingestion_webhook_url?: string | null;
          n8n_chat_webhook_url?: string | null;
          n8n_resync_webhook_url?: string | null;
          n8n_webhook_hmac_secret_ciphertext?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_secrets_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: true;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          }
        ];
      };
      contacts_leads: {
        Row: {
          id: string;
          workspace_id: string;
          owner_id: string | null;
          full_name: string;
          title: string | null;
          company: string;
          niche: string | null;
          email: string;
          phone: string | null;
          channel: CrmChannel;
          lead_score: number;
          deal_stage: CrmDealStage;
          estimated_value: number;
          ai_status: string;
          handoff_status: string;
          ai_action: string | null;
          slack_channel: string | null;
          ai_summary: string | null;
          notes: Json;
          last_activity_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          owner_id?: string | null;
          full_name: string;
          title?: string | null;
          company: string;
          niche?: string | null;
          email: string;
          phone?: string | null;
          channel?: CrmChannel;
          lead_score?: number;
          deal_stage?: CrmDealStage;
          estimated_value?: number;
          ai_status?: string;
          handoff_status?: string;
          ai_action?: string | null;
          slack_channel?: string | null;
          ai_summary?: string | null;
          notes?: Json;
          last_activity_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          owner_id?: string | null;
          full_name?: string;
          title?: string | null;
          company?: string;
          niche?: string | null;
          email?: string;
          phone?: string | null;
          channel?: CrmChannel;
          lead_score?: number;
          deal_stage?: CrmDealStage;
          estimated_value?: number;
          ai_status?: string;
          handoff_status?: string;
          ai_action?: string | null;
          slack_channel?: string | null;
          ai_summary?: string | null;
          notes?: Json;
          last_activity_at?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contacts_leads_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contacts_leads_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "workspace_members";
            referencedColumns: ["id"];
          }
        ];
      };
      deals: {
        Row: {
          id: string;
          workspace_id: string;
          contact_id: string | null;
          owner_id: string | null;
          title: string;
          company: string;
          niche: string | null;
          stage: CrmDealStage;
          value: number;
          win_probability: number;
          position: number;
          ai_assisted: boolean;
          notes: string | null;
          expected_close_date: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          contact_id?: string | null;
          owner_id?: string | null;
          title: string;
          company: string;
          niche?: string | null;
          stage?: CrmDealStage;
          value?: number;
          win_probability?: number;
          position?: number;
          ai_assisted?: boolean;
          notes?: string | null;
          expected_close_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          contact_id?: string | null;
          owner_id?: string | null;
          title?: string;
          company?: string;
          niche?: string | null;
          stage?: CrmDealStage;
          value?: number;
          win_probability?: number;
          position?: number;
          ai_assisted?: boolean;
          notes?: string | null;
          expected_close_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "deals_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deals_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts_leads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deals_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "workspace_members";
            referencedColumns: ["id"];
          }
        ];
      };
      conversations: {
        Row: {
          id: string;
          workspace_id: string;
          contact_id: string | null;
          channel: CrmChannel;
          status: ConversationStatus;
          ai_paused: boolean;
          confidence_score: number;
          intent: string | null;
          assigned_to: string | null;
          slack_channel: string | null;
          escalation_trigger: string | null;
          unread: boolean;
          last_message_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          contact_id?: string | null;
          channel?: CrmChannel;
          status?: ConversationStatus;
          ai_paused?: boolean;
          confidence_score?: number;
          intent?: string | null;
          assigned_to?: string | null;
          slack_channel?: string | null;
          escalation_trigger?: string | null;
          unread?: boolean;
          last_message_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          contact_id?: string | null;
          channel?: CrmChannel;
          status?: ConversationStatus;
          ai_paused?: boolean;
          confidence_score?: number;
          intent?: string | null;
          assigned_to?: string | null;
          slack_channel?: string | null;
          escalation_trigger?: string | null;
          unread?: boolean;
          last_message_at?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts_leads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "workspace_members";
            referencedColumns: ["id"];
          }
        ];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          workspace_id: string;
          sender_role: MessageSenderRole;
          sender_name: string | null;
          content_markdown: string;
          citations: Json;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          workspace_id: string;
          sender_role: MessageSenderRole;
          sender_name?: string | null;
          content_markdown: string;
          citations?: Json;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          workspace_id?: string;
          sender_role?: MessageSenderRole;
          sender_name?: string | null;
          content_markdown?: string;
          citations?: Json;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          }
        ];
      };
      tasks: {
        Row: {
          id: string;
          workspace_id: string;
          contact_id: string | null;
          deal_id: string | null;
          assigned_to: string | null;
          title: string;
          description: string | null;
          status: CrmTaskStatus;
          priority: CrmTaskPriority;
          task_type: string;
          is_ai_generated: boolean;
          due_at: string | null;
          completed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          contact_id?: string | null;
          deal_id?: string | null;
          assigned_to?: string | null;
          title: string;
          description?: string | null;
          status?: CrmTaskStatus;
          priority?: CrmTaskPriority;
          task_type?: string;
          is_ai_generated?: boolean;
          due_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          contact_id?: string | null;
          deal_id?: string | null;
          assigned_to?: string | null;
          title?: string;
          description?: string | null;
          status?: CrmTaskStatus;
          priority?: CrmTaskPriority;
          task_type?: string;
          is_ai_generated?: boolean;
          due_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts_leads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_deal_id_fkey";
            columns: ["deal_id"];
            isOneToOne: false;
            referencedRelation: "deals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "workspace_members";
            referencedColumns: ["id"];
          }
        ];
      };
      knowledge_sources: {
        Row: {
          id: string;
          workspace_id: string;
          name: string;
          source_type: KnowledgeSourceDbType;
          source_url: string;
          sync_status: KnowledgeSyncDbStatus;
          auto_sync: boolean;
          sync_frequency: KnowledgeSyncFrequency;
          chunk_count: number;
          size_label: string | null;
          last_synced_at: string | null;
          error_message: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          name: string;
          source_type: KnowledgeSourceDbType;
          source_url: string;
          sync_status?: KnowledgeSyncDbStatus;
          auto_sync?: boolean;
          sync_frequency?: KnowledgeSyncFrequency;
          chunk_count?: number;
          size_label?: string | null;
          last_synced_at?: string | null;
          error_message?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          name?: string;
          source_type?: KnowledgeSourceDbType;
          source_url?: string;
          sync_status?: KnowledgeSyncDbStatus;
          auto_sync?: boolean;
          sync_frequency?: KnowledgeSyncFrequency;
          chunk_count?: number;
          size_label?: string | null;
          last_synced_at?: string | null;
          error_message?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "knowledge_sources_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          }
        ];
      };
      document_chunks: {
        Row: {
          id: string;
          workspace_id: string;
          source_id: string;
          chunk_index: number;
          content: string;
          metadata: Json;
          embedding: number[] | string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          source_id: string;
          chunk_index: number;
          content: string;
          metadata?: Json;
          embedding?: number[] | string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          source_id?: string;
          chunk_index?: number;
          content?: string;
          metadata?: Json;
          embedding?: number[] | string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "document_chunks_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "document_chunks_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "knowledge_sources";
            referencedColumns: ["id"];
          }
        ];
      };
      agent_configs: {
        Row: {
          id: string;
          workspace_id: string;
          agent_name: string;
          role_title: string;
          tone: WorkspaceDefaultTone;
          llm_model: string;
          greeting_message: string;
          system_prompt: string;
          temperature: number;
          top_k: number;
          confidence_threshold: number;
          selected_source_ids: string[];
          require_citations: boolean;
          strict_fallback: boolean;
          escalate_on_trigger: boolean;
          slack_alert_channel: string;
          sync_qualified_leads: boolean;
          escalation_rules: Json;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          agent_name?: string;
          role_title?: string;
          tone?: WorkspaceDefaultTone;
          llm_model?: string;
          greeting_message?: string;
          system_prompt?: string;
          temperature?: number;
          top_k?: number;
          confidence_threshold?: number;
          selected_source_ids?: string[];
          require_citations?: boolean;
          strict_fallback?: boolean;
          escalate_on_trigger?: boolean;
          slack_alert_channel?: string;
          sync_qualified_leads?: boolean;
          escalation_rules?: Json;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          agent_name?: string;
          role_title?: string;
          tone?: WorkspaceDefaultTone;
          llm_model?: string;
          greeting_message?: string;
          system_prompt?: string;
          temperature?: number;
          top_k?: number;
          confidence_threshold?: number;
          selected_source_ids?: string[];
          require_citations?: boolean;
          strict_fallback?: boolean;
          escalate_on_trigger?: boolean;
          slack_alert_channel?: string;
          sync_qualified_leads?: boolean;
          escalation_rules?: Json;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agent_configs_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: true;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          }
        ];
      };
      n8n_workflows: {
        Row: {
          id: string;
          workspace_id: string;
          name: string;
          description: string | null;
          trigger_type: N8nTriggerType;
          trigger_label: string;
          steps_pipeline: Json;
          webhook_url: string | null;
          is_active: boolean;
          run_count: number;
          success_rate_pct: number;
          avg_duration_ms: number;
          last_run_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          name: string;
          description?: string | null;
          trigger_type: N8nTriggerType;
          trigger_label: string;
          steps_pipeline?: Json;
          webhook_url?: string | null;
          is_active?: boolean;
          run_count?: number;
          success_rate_pct?: number;
          avg_duration_ms?: number;
          last_run_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          name?: string;
          description?: string | null;
          trigger_type?: N8nTriggerType;
          trigger_label?: string;
          steps_pipeline?: Json;
          webhook_url?: string | null;
          is_active?: boolean;
          run_count?: number;
          success_rate_pct?: number;
          avg_duration_ms?: number;
          last_run_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "n8n_workflows_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          }
        ];
      };
      n8n_execution_logs: {
        Row: {
          id: string;
          workspace_id: string;
          workflow_id: string;
          status: N8nExecutionStatus;
          trigger_source: string | null;
          duration_ms: number;
          request_payload: Json;
          response_payload: Json;
          error_message: string | null;
          executed_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          workflow_id: string;
          status: N8nExecutionStatus;
          trigger_source?: string | null;
          duration_ms?: number;
          request_payload?: Json;
          response_payload?: Json;
          error_message?: string | null;
          executed_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          workflow_id?: string;
          status?: N8nExecutionStatus;
          trigger_source?: string | null;
          duration_ms?: number;
          request_payload?: Json;
          response_payload?: Json;
          error_message?: string | null;
          executed_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "n8n_execution_logs_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "n8n_execution_logs_workflow_id_fkey";
            columns: ["workflow_id"];
            isOneToOne: false;
            referencedRelation: "n8n_workflows";
            referencedColumns: ["id"];
          }
        ];
      };
      slack_routings: {
        Row: {
          id: string;
          workspace_id: string;
          slack_channel: string;
          purpose: string | null;
          event_type: string;
          routing_rule: string;
          agent_behavior: string | null;
          messages_forwarded_30d: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          slack_channel: string;
          purpose?: string | null;
          event_type: string;
          routing_rule: string;
          agent_behavior?: string | null;
          messages_forwarded_30d?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          slack_channel?: string;
          purpose?: string | null;
          event_type?: string;
          routing_rule?: string;
          agent_behavior?: string | null;
          messages_forwarded_30d?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "slack_routings_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_workspace_member: {
        Args: {
          target_workspace_id: string;
        };
        Returns: boolean;
      };
      has_workspace_role: {
        Args: {
          target_workspace_id: string;
          allowed_roles: string[];
        };
        Returns: boolean;
      };
      match_document_chunks: {
        Args: {
          query_embedding: number[] | string;
          target_workspace_id: string;
          match_threshold?: number;
          match_count?: number;
          filter_source_ids?: string[] | null;
        };
        Returns: {
          id: string;
          source_id: string;
          source_name: string;
          source_type: string;
          chunk_index: number;
          content: string;
          metadata: Json;
          similarity: number;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

export type PublicSchema = Database["public"];
export type Tables<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"];

export type WorkspaceRow = Tables<"workspaces">;
export type WorkspaceMemberRow = Tables<"workspace_members">;
export type BillingSubscriptionRow = Tables<"billing_subscriptions">;
export type BillingInvoiceRow = Tables<"billing_invoices">;
export type WorkspaceApiKeyRow = Tables<"workspace_api_keys">;
export type WorkspaceSecretRow = Tables<"workspace_secrets">;
export type ContactLeadRow = Tables<"contacts_leads">;
export type DealRow = Tables<"deals">;
export type ConversationRow = Tables<"conversations">;
export type MessageRow = Tables<"messages">;
export type TaskRow = Tables<"tasks">;
export type KnowledgeSourceRow = Tables<"knowledge_sources">;
export type DocumentChunkRow = Tables<"document_chunks">;
export type AgentConfigRow = Tables<"agent_configs">;
export type N8nWorkflowRow = Tables<"n8n_workflows">;
export type N8nExecutionLogRow = Tables<"n8n_execution_logs">;
export type SlackRoutingRow = Tables<"slack_routings">;

export type MatchDocumentChunkResult =
  PublicSchema["Functions"]["match_document_chunks"]["Returns"][number];
