"use client";

import { useQuery } from "@tanstack/react-query";
import {
  DEFAULT_INTEGRATION_CATALOG,
  EMPTY_AI_PERSONA_CONFIG,
  EMPTY_BILLING_SUMMARY,
  EMPTY_WORKSPACE_SETTINGS,
  PLAYGROUND_PROMPT_TEMPLATES,
} from "@/lib/crm/defaults";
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
  return { ...query, data: query.data ?? [] };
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
  return { ...query, data: query.data ?? [] };
}

export function useDeals() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["deals", workspaceId],
    queryFn: () => fetchDealsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? [] };
}

export function useConversations() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["conversations", workspaceId],
    queryFn: () => fetchConversationsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? [] };
}

export function useTasks() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["tasks", workspaceId],
    queryFn: () => fetchTasksQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? [] };
}

export function useActivityTimeline() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["activity-timeline", workspaceId],
    queryFn: () => fetchActivityTimelineQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? [] };
}

export function useKnowledgeSources() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["knowledge-sources", workspaceId],
    queryFn: () => fetchKnowledgeSourcesQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? [] };
}

export function useKnowledgeChunks() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["knowledge-chunks", workspaceId],
    queryFn: () => fetchKnowledgeChunksQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? {} };
}

export function usePlaygroundPresets() {
  const query = useQuery({
    queryKey: ["playground-presets"],
    queryFn: fetchPlaygroundPresetsQuery,
    staleTime: Infinity,
  });
  return { ...query, data: query.data ?? PLAYGROUND_PROMPT_TEMPLATES };
}

export function useAiPersona() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["ai-persona", workspaceId],
    queryFn: () => fetchAiPersonaQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? EMPTY_AI_PERSONA_CONFIG };
}

export function useWorkflows() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["workflows", workspaceId],
    queryFn: () => fetchWorkflowsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? [] };
}

export function useWorkflowExecutions() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["workflow-executions", workspaceId],
    queryFn: () => fetchWorkflowExecutionsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? [] };
}

export function useWebhookEndpoints() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["webhook-endpoints", workspaceId],
    queryFn: () => fetchWebhookEndpointsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? [] };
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
      slackMappings: [],
      integrations: DEFAULT_INTEGRATION_CATALOG,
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
  return { ...query, data: query.data ?? [] };
}

export function useBillingSummary() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["billing-summary", workspaceId],
    queryFn: () => fetchBillingSummaryQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? EMPTY_BILLING_SUMMARY };
}

export function useWorkspaceSettings() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["workspace-settings", workspaceId],
    queryFn: () => fetchWorkspaceSettingsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? EMPTY_WORKSPACE_SETTINGS };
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
    data: query.data ?? [],
  };
}

export function useNotifications() {
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const query = useQuery({
    queryKey: ["workspace-notifications", workspaceId],
    queryFn: () => fetchNotificationsQuery(workspaceId, isDemoMode),
    staleTime: useLiveStaleTime(workspaceId, isDemoMode),
  });
  return { ...query, data: query.data ?? [] };
}
