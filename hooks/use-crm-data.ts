"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ACTIVITY_TIMELINE,
  AI_PERSONA_CONFIG,
  BILLING_SUMMARY,
  CONTACTS_LEADS,
  CONVERSATION_THREADS,
  DEALS_PIPELINE,
  INTEGRATIONS_LIST,
  KNOWLEDGE_CHUNKS_BY_SOURCE,
  KNOWLEDGE_SOURCES,
  N8N_WORKFLOWS,
  PLAYGROUND_PRESETS,
  SLACK_MAPPINGS,
  TASKS_LIST,
  TEAM_MEMBERS,
  WEBHOOK_ENDPOINTS,
  WORKFLOW_EXECUTIONS,
  WORKSPACE_API_KEYS,
  WORKSPACE_NOTIFICATIONS,
  WORKSPACE_SETTINGS,
  WORKSPACES,
} from "@/data/mock-data";
import {
  fetchActivityTimelineQuery,
  fetchAiPersonaQuery,
  fetchApiKeysQuery,
  fetchBillingSummaryQuery,
  fetchContactsQuery,
  fetchConversationsQuery,
  fetchDashboardMetricsQuery,
  fetchDealsQuery,
  fetchIntegrationsBundleQuery,
  fetchKnowledgeChunksQuery,
  fetchKnowledgeSourcesQuery,
  fetchNotificationsQuery,
  fetchPlaygroundPresetsQuery,
  fetchTasksQuery,
  fetchTeamMembersQuery,
  fetchWebhookEndpointsQuery,
  fetchWorkflowExecutionsQuery,
  fetchWorkflowsQuery,
  fetchWorkspaceSettingsQuery,
  fetchWorkspacesQuery,
} from "@/lib/crm/queries";
import { buildDashboardAnalyticsFromLiveTables, isLiveSupabaseWorkspace } from "@/lib/crm/mappers";
import { useActiveWorkspaceKey } from "@/hooks/use-crm-mutations";
import type { ChannelType } from "@/types/crm";

function useLiveStaleTime(workspaceId: string, isDemoMode: boolean): number {
  return isLiveSupabaseWorkspace(workspaceId, isDemoMode) ? 30_000 : Infinity;
}

export function useWorkspaces() {
  const { isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["workspaces", isDemoMode ? "demo" : "live"],
    queryFn: () => fetchWorkspacesQuery(isDemoMode),
    staleTime: isDemoMode ? Infinity : 60_000,
  });
  return { ...query, data: query.data ?? WORKSPACES };
}

export function useDashboardMetrics(
  range: "7d" | "30d" | "90d" = "30d",
  channelFilter: "All" | ChannelType = "All"
) {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["dashboard-metrics", workspaceId, range, channelFilter],
    queryFn: () =>
      fetchDashboardMetricsQuery(workspaceId, isDemoMode, range, channelFilter),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });

  const fallback = buildDashboardAnalyticsFromLiveTables({
    range,
    channelFilter,
    conversations: [],
    messages: [],
    contacts: [],
    deals: [],
    executions: [],
  });

  return { ...query, data: query.data ?? fallback };
}

export function useContacts() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["contacts", workspaceId],
    queryFn: () => fetchContactsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? CONTACTS_LEADS };
}

export function useDeals() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["deals", workspaceId],
    queryFn: () => fetchDealsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? DEALS_PIPELINE };
}

export function useConversations() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["conversations", workspaceId],
    queryFn: () => fetchConversationsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? CONVERSATION_THREADS };
}

export function useTasks() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["tasks", workspaceId],
    queryFn: () => fetchTasksQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? TASKS_LIST };
}

export function useActivityTimeline() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["activity-timeline", workspaceId],
    queryFn: () => fetchActivityTimelineQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? ACTIVITY_TIMELINE };
}

export function useKnowledgeSources() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["knowledge-sources", workspaceId],
    queryFn: () => fetchKnowledgeSourcesQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? KNOWLEDGE_SOURCES };
}

export function useKnowledgeChunks() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["knowledge-chunks", workspaceId],
    queryFn: () => fetchKnowledgeChunksQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? KNOWLEDGE_CHUNKS_BY_SOURCE };
}

export function usePlaygroundPresets() {
  const query = useQuery({
    queryKey: ["playground-presets"],
    queryFn: fetchPlaygroundPresetsQuery,
    staleTime: Infinity,
  });
  return { ...query, data: query.data ?? PLAYGROUND_PRESETS };
}

export function useAiPersona() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["ai-persona", workspaceId],
    queryFn: () => fetchAiPersonaQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? AI_PERSONA_CONFIG };
}

export function useWorkflows() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["workflows", workspaceId],
    queryFn: () => fetchWorkflowsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? N8N_WORKFLOWS };
}

export function useWorkflowExecutions() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["workflow-executions", workspaceId],
    queryFn: () => fetchWorkflowExecutionsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? WORKFLOW_EXECUTIONS };
}

export function useWebhookEndpoints() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["webhook-endpoints", workspaceId],
    queryFn: () => fetchWebhookEndpointsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? WEBHOOK_ENDPOINTS };
}

export function useIntegrations() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["integrations", workspaceId],
    queryFn: () => fetchIntegrationsBundleQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return {
    ...query,
    data: query.data ?? {
      slackMappings: SLACK_MAPPINGS,
      integrations: INTEGRATIONS_LIST,
    },
  };
}

export function useTeamMembers() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["team-members", workspaceId],
    queryFn: () => fetchTeamMembersQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? TEAM_MEMBERS };
}

export function useBillingSummary() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["billing-summary", workspaceId],
    queryFn: () => fetchBillingSummaryQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? BILLING_SUMMARY };
}

export function useWorkspaceSettings() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["workspace-settings", workspaceId],
    queryFn: () => fetchWorkspaceSettingsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? WORKSPACE_SETTINGS };
}

export function useApiKeys() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["workspace-api-keys", workspaceId],
    queryFn: () => fetchApiKeysQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return {
    ...query,
    data:
      query.data ??
      (isLiveSupabaseWorkspace(workspaceId, isDemoMode)
        ? []
        : WORKSPACE_API_KEYS),
  };
}

export function useNotifications() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["workspace-notifications", workspaceId],
    queryFn: () => fetchNotificationsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? WORKSPACE_NOTIFICATIONS };
}
