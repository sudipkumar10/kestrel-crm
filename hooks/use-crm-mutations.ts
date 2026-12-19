"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useWorkspaceContext } from "@/components/providers/workspace-provider";
import { useUiStore } from "@/stores/ui-store";
import { toast } from "@/stores/toast-store";
import {
  addContactNoteMutation,
  batchUpdateContactStageMutation,
  createContactLeadMutation,
  createDealMutation,
  createTaskMutation,
  createWorkflowMutation,
  deleteContactsMutation,
  deleteKnowledgeSourceMutation,
  escalateConversationToSlackMutation,
  insertWorkflowExecutionLogMutation,
  markConversationReadMutation,
  moveDealStageMutation,
  saveAgentPersonaMutation,
  saveSlackRoutingMutation,
  sendConversationMessageMutation,
  toggleConversationAiPauseMutation,
  toggleSlackRoutingMutation,
  toggleTaskStatusMutation,
  toggleWorkflowActiveMutation,
  updateContactLeadStageMutation,
  updateDealDetailsMutation,
  updateWorkflowConfigMutation,
} from "@/lib/crm/mutations";
import {
  createWorkspaceApiKeyAction,
  inviteWorkspaceMemberAction,
  removeWorkspaceMemberAction,
  revokeWorkspaceApiKeyAction,
  saveWorkspaceSettingsAction,
  updateBillingPaymentAction,
  updateBillingPlanAction,
  updateWorkspaceMemberAction,
} from "@/app/actions/crm-admin";
import { deployPersonaToSlackAction } from "@/app/actions/n8n";
import { stageDefaultProbability } from "@/lib/crm/mappers";
import type {
  AiPersonaConfig,
  BillingSummary,
  ContactLead,
  ContactNote,
  ConversationMessage,
  ConversationThread,
  DealItem,
  DealStage,
  KnowledgeChunkPreview,
  KnowledgeSource,
  ModulePermission,
  RagCitation,
  SlackChannelMapping,
  TaskItem,
  TaskStatus,
  TeamMember,
  TeamRole,
  WorkflowExecutionLog,
  WorkflowItem,
  WorkspaceApiKey,
  WorkspaceSettings,
} from "@/types/crm";

export function useActiveWorkspaceKey() {
  const { activeWorkspace, isDemoMode } = useWorkspaceContext();
  const uiWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const workspaceId = activeWorkspace?.workspaceId || uiWorkspaceId || "";
  return { workspaceId, isDemoMode };
}

export function useCreateLeadMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: (lead: ContactLead) =>
      createContactLeadMutation(workspaceId, isDemoMode, lead),
    onMutate: async (lead) => {
      await queryClient.cancelQueries({ queryKey: ["contacts", workspaceId] });
      const prev = queryClient.getQueryData<ContactLead[]>([
        "contacts",
        workspaceId,
      ]);
      queryClient.setQueryData<ContactLead[]>(
        ["contacts", workspaceId],
        (old = []) => [lead, ...old]
      );
      return { prev };
    },
    onSuccess: (created, temp) => {
      queryClient.setQueryData<ContactLead[]>(
        ["contacts", workspaceId],
        (old = []) => old.map((c) => (c.id === temp.id ? created : c))
      );
      toast.success("Lead saved", `${created.name} (${created.company}) added.`);
      void queryClient.invalidateQueries({
        queryKey: ["dashboard-metrics", workspaceId],
      });
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["contacts", workspaceId], ctx.prev);
      }
      toast.error(
        "Failed to create lead",
        err instanceof Error ? err.message : "Database write failed."
      );
    },
  });
}

export function useUpdateContactStageMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: ({
      contactId,
      dealStage,
    }: {
      contactId: string;
      dealStage: DealStage;
    }) =>
      updateContactLeadStageMutation(
        workspaceId,
        isDemoMode,
        contactId,
        dealStage
      ),
    onMutate: async ({ contactId, dealStage }) => {
      await queryClient.cancelQueries({ queryKey: ["contacts", workspaceId] });
      const prev = queryClient.getQueryData<ContactLead[]>([
        "contacts",
        workspaceId,
      ]);
      queryClient.setQueryData<ContactLead[]>(
        ["contacts", workspaceId],
        (old = []) =>
          old.map((c) =>
            c.id === contactId
              ? { ...c, dealStage, lastActivity: "Just now" }
              : c
          )
      );
      return { prev };
    },
    onSuccess: (_data, vars) => {
      toast.success("Lead stage updated", `Moved to ${vars.dealStage}.`);
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["contacts", workspaceId], ctx.prev);
      }
      toast.error(
        "Unable to update lead stage",
        err instanceof Error ? err.message : "Update failed."
      );
    },
  });
}

export function useBatchUpdateContactStageMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: ({
      ids,
      dealStage,
    }: {
      ids: string[];
      dealStage: DealStage;
    }) => batchUpdateContactStageMutation(workspaceId, isDemoMode, ids, dealStage),
    onMutate: async ({ ids, dealStage }) => {
      await queryClient.cancelQueries({ queryKey: ["contacts", workspaceId] });
      const prev = queryClient.getQueryData<ContactLead[]>([
        "contacts",
        workspaceId,
      ]);
      queryClient.setQueryData<ContactLead[]>(
        ["contacts", workspaceId],
        (old = []) =>
          old.map((c) =>
            ids.includes(c.id)
              ? { ...c, dealStage, lastActivity: "Just now" }
              : c
          )
      );
      return { prev };
    },
    onSuccess: (_data, vars) => {
      toast.success(
        "Leads updated",
        `${vars.ids.length} contacts moved to ${vars.dealStage}.`
      );
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["contacts", workspaceId], ctx.prev);
      }
      toast.error(
        "Batch update failed",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useAddContactNoteMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: ({
      contactId,
      nextNotes,
    }: {
      contactId: string;
      nextNotes: ContactNote[];
    }) =>
      addContactNoteMutation(workspaceId, isDemoMode, contactId, nextNotes),
    onMutate: async ({ contactId, nextNotes }) => {
      await queryClient.cancelQueries({ queryKey: ["contacts", workspaceId] });
      const prev = queryClient.getQueryData<ContactLead[]>([
        "contacts",
        workspaceId,
      ]);
      queryClient.setQueryData<ContactLead[]>(
        ["contacts", workspaceId],
        (old = []) =>
          old.map((c) =>
            c.id === contactId
              ? { ...c, notes: nextNotes, lastActivity: "Just now" }
              : c
          )
      );
      return { prev };
    },
    onSuccess: () => {
      toast.success("Note saved to contact record");
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["contacts", workspaceId], ctx.prev);
      }
      toast.error(
        "Failed to save note",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useDeleteLeadsMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: (ids: string[]) =>
      deleteContactsMutation(workspaceId, isDemoMode, ids),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: ["contacts", workspaceId] });
      const prev = queryClient.getQueryData<ContactLead[]>([
        "contacts",
        workspaceId,
      ]);
      queryClient.setQueryData<ContactLead[]>(
        ["contacts", workspaceId],
        (old = []) => old.filter((c) => !ids.includes(c.id))
      );
      return { prev };
    },
    onSuccess: (_data, ids) => {
      toast.success(
        "Contacts removed",
        `Deleted ${ids.length} selected contact${ids.length === 1 ? "" : "s"}.`
      );
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["contacts", workspaceId], ctx.prev);
      }
      toast.error(
        "Delete blocked",
        err instanceof Error ? err.message : "Insufficient permissions."
      );
    },
  });
}

export function useCreateDealMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: (deal: DealItem) =>
      createDealMutation(workspaceId, isDemoMode, deal),
    onMutate: async (deal) => {
      await queryClient.cancelQueries({ queryKey: ["deals", workspaceId] });
      const prev = queryClient.getQueryData<DealItem[]>(["deals", workspaceId]);
      queryClient.setQueryData<DealItem[]>(
        ["deals", workspaceId],
        (old = []) => [deal, ...old]
      );
      return { prev };
    },
    onSuccess: (created, temp) => {
      queryClient.setQueryData<DealItem[]>(
        ["deals", workspaceId],
        (old = []) => old.map((d) => (d.id === temp.id ? created : d))
      );
      toast.success("Deal created", `${created.title} ($${created.value.toLocaleString()})`);
      void queryClient.invalidateQueries({
        queryKey: ["dashboard-metrics", workspaceId],
      });
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["deals", workspaceId], ctx.prev);
      }
      toast.error(
        "Failed to create deal",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useMoveDealMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: ({
      dealId,
      nextStage,
      position,
    }: {
      dealId: string;
      nextStage: DealStage;
      position?: number;
    }) =>
      moveDealStageMutation(
        workspaceId,
        isDemoMode,
        dealId,
        nextStage,
        position
      ),
    onMutate: async ({ dealId, nextStage }) => {
      await queryClient.cancelQueries({ queryKey: ["deals", workspaceId] });
      const prev = queryClient.getQueryData<DealItem[]>(["deals", workspaceId]);
      queryClient.setQueryData<DealItem[]>(
        ["deals", workspaceId],
        (old = []) =>
          old.map((d) =>
            d.id === dealId
              ? {
                  ...d,
                  stage: nextStage,
                  probability: stageDefaultProbability(nextStage),
                  lastTouch: "Just now",
                }
              : d
          )
      );
      return { prev };
    },
    onSuccess: (_data, vars) => {
      toast.success("Pipeline stage updated", `Moved deal to ${vars.nextStage}.`);
      void queryClient.invalidateQueries({
        queryKey: ["dashboard-metrics", workspaceId],
      });
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["deals", workspaceId], ctx.prev);
      }
      toast.error(
        "Failed to move deal",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useUpdateDealDetailsMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: ({
      dealId,
      notes,
      stage,
    }: {
      dealId: string;
      notes?: string;
      stage?: DealStage;
    }) =>
      updateDealDetailsMutation(workspaceId, isDemoMode, dealId, {
        notes,
        stage,
      }),
    onMutate: async ({ dealId, notes, stage }) => {
      await queryClient.cancelQueries({ queryKey: ["deals", workspaceId] });
      const prev = queryClient.getQueryData<DealItem[]>(["deals", workspaceId]);
      queryClient.setQueryData<DealItem[]>(
        ["deals", workspaceId],
        (old = []) =>
          old.map((d) =>
            d.id === dealId
              ? {
                  ...d,
                  notes: typeof notes === "string" ? notes : d.notes,
                  stage: stage ?? d.stage,
                  probability: stage
                    ? stageDefaultProbability(stage)
                    : d.probability,
                  lastTouch: "Just now",
                }
              : d
          )
      );
      return { prev };
    },
    onSuccess: () => {
      toast.success("Deal details saved");
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["deals", workspaceId], ctx.prev);
      }
      toast.error(
        "Failed to update deal",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useSendInboxMessageMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: ({
      conversationId,
      message,
    }: {
      conversationId: string;
      message: ConversationMessage;
    }) =>
      sendConversationMessageMutation(
        workspaceId,
        isDemoMode,
        conversationId,
        message
      ),
    onMutate: async ({ conversationId, message }) => {
      await queryClient.cancelQueries({
        queryKey: ["conversations", workspaceId],
      });
      const prev = queryClient.getQueryData<ConversationThread[]>([
        "conversations",
        workspaceId,
      ]);
      queryClient.setQueryData<ConversationThread[]>(
        ["conversations", workspaceId],
        (old = []) =>
          old.map((t) =>
            t.id === conversationId
              ? {
                  ...t,
                  updatedAt: "Just now",
                  unread: false,
                  messages: [...t.messages, message],
                }
              : t
          )
      );
      return { prev };
    },
    onSuccess: (savedMsg, vars) => {
      // Replace temporary message ID with persisted DB UUID so Realtime dedupes cleanly
      queryClient.setQueryData<ConversationThread[]>(
        ["conversations", workspaceId],
        (old = []) =>
          old.map((t) => {
            if (t.id !== vars.conversationId) return t;
            const hasSavedId = t.messages.some((m) => m.id === savedMsg.id);
            if (hasSavedId && savedMsg.id !== vars.message.id) {
              return {
                ...t,
                messages: t.messages.filter((m) => m.id !== vars.message.id),
              };
            }
            return {
              ...t,
              messages: t.messages.map((m) =>
                m.id === vars.message.id ? savedMsg : m
              ),
            };
          })
      );
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["conversations", workspaceId], ctx.prev);
      }
      toast.error(
        "Message failed to send",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useToggleAiPauseMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: ({
      conversationId,
      nextPaused,
      systemMessage,
    }: {
      conversationId: string;
      nextPaused: boolean;
      systemMessage: ConversationMessage;
    }) =>
      toggleConversationAiPauseMutation(
        workspaceId,
        isDemoMode,
        conversationId,
        nextPaused,
        systemMessage
      ),
    onMutate: async ({ conversationId, nextPaused, systemMessage }) => {
      await queryClient.cancelQueries({
        queryKey: ["conversations", workspaceId],
      });
      const prev = queryClient.getQueryData<ConversationThread[]>([
        "conversations",
        workspaceId,
      ]);
      queryClient.setQueryData<ConversationThread[]>(
        ["conversations", workspaceId],
        (old = []) =>
          old.map((t) =>
            t.id === conversationId
              ? {
                  ...t,
                  aiPaused: nextPaused,
                  status: nextPaused ? "Human Assigned" : "AI Active",
                  updatedAt: "Just now",
                  messages: [...t.messages, systemMessage],
                }
              : t
          )
      );
      return { prev };
    },
    onSuccess: (savedMsg, vars) => {
      queryClient.setQueryData<ConversationThread[]>(
        ["conversations", workspaceId],
        (old = []) =>
          old.map((t) =>
            t.id === vars.conversationId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === vars.systemMessage.id ? savedMsg : m
                  ),
                }
              : t
          )
      );
      toast.info(
        vars.nextPaused ? "AI Agent Paused" : "AI Agent Resumed",
        vars.nextPaused
          ? "Human takeover is active for this thread."
          : "Automated RAG replies resumed."
      );
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["conversations", workspaceId], ctx.prev);
      }
      toast.error(
        "Failed to toggle AI state",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useEscalateThreadMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: ({
      conversationId,
      slackChannel,
      systemMessage,
    }: {
      conversationId: string;
      slackChannel: string;
      systemMessage: ConversationMessage;
    }) =>
      escalateConversationToSlackMutation(
        workspaceId,
        isDemoMode,
        conversationId,
        slackChannel,
        systemMessage
      ),
    onMutate: async ({ conversationId, systemMessage }) => {
      await queryClient.cancelQueries({
        queryKey: ["conversations", workspaceId],
      });
      const prev = queryClient.getQueryData<ConversationThread[]>([
        "conversations",
        workspaceId,
      ]);
      queryClient.setQueryData<ConversationThread[]>(
        ["conversations", workspaceId],
        (old = []) =>
          old.map((t) =>
            t.id === conversationId
              ? {
                  ...t,
                  status: "Needs Escalation",
                  inboxBucket: "Escalated to Slack",
                  aiPaused: true,
                  unread: false,
                  updatedAt: "Just now",
                  messages: [...t.messages, systemMessage],
                }
              : t
          )
      );
      return { prev };
    },
    onSuccess: (savedMsg, vars) => {
      queryClient.setQueryData<ConversationThread[]>(
        ["conversations", workspaceId],
        (old = []) =>
          old.map((t) =>
            t.id === vars.conversationId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === vars.systemMessage.id ? savedMsg : m
                  ),
                }
              : t
          )
      );
      toast.success(
        `Escalated to ${vars.slackChannel}`,
        "Transcript routed to Slack and AI paused."
      );
      void queryClient.invalidateQueries({
        queryKey: ["activity-timeline", workspaceId],
      });
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["conversations", workspaceId], ctx.prev);
      }
      toast.error(
        "Escalation failed",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useMarkThreadReadMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: (conversationId: string) =>
      markConversationReadMutation(workspaceId, isDemoMode, conversationId),
    onMutate: async (conversationId) => {
      queryClient.setQueryData<ConversationThread[]>(
        ["conversations", workspaceId],
        (old = []) =>
          old.map((t) =>
            t.id === conversationId ? { ...t, unread: false } : t
          )
      );
    },
  });
}

export function useCreateTaskMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: (task: TaskItem) =>
      createTaskMutation(workspaceId, isDemoMode, task),
    onMutate: async (task) => {
      await queryClient.cancelQueries({ queryKey: ["tasks", workspaceId] });
      const prev = queryClient.getQueryData<TaskItem[]>(["tasks", workspaceId]);
      queryClient.setQueryData<TaskItem[]>(
        ["tasks", workspaceId],
        (old = []) => [task, ...old]
      );
      return { prev };
    },
    onSuccess: (created, temp) => {
      queryClient.setQueryData<TaskItem[]>(
        ["tasks", workspaceId],
        (old = []) => old.map((t) => (t.id === temp.id ? created : t))
      );
      toast.success("Task created", created.title);
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["tasks", workspaceId], ctx.prev);
      }
      toast.error(
        "Failed to create task",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useToggleTaskMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: ({
      taskId,
      nextStatus,
    }: {
      taskId: string;
      nextStatus: TaskStatus;
    }) => toggleTaskStatusMutation(workspaceId, isDemoMode, taskId, nextStatus),
    onMutate: async ({ taskId, nextStatus }) => {
      await queryClient.cancelQueries({ queryKey: ["tasks", workspaceId] });
      const prev = queryClient.getQueryData<TaskItem[]>(["tasks", workspaceId]);
      queryClient.setQueryData<TaskItem[]>(
        ["tasks", workspaceId],
        (old = []) =>
          old.map((t) =>
            t.id === taskId ? { ...t, status: nextStatus } : t
          )
      );
      return { prev };
    },
    onSuccess: (_data, vars) => {
      toast.success(
        vars.nextStatus === "Completed" ? "Task completed" : "Task reopened"
      );
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["tasks", workspaceId], ctx.prev);
      }
      toast.error(
        "Task update failed",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useIngestKnowledgeSourceMutation() {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: async (source: KnowledgeSource) => {
      const response = await fetch("/api/n8n/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspace_id: workspaceId,
          title: source.title,
          source_type: source.type,
          url_or_path: source.urlOrPath,
          sync_frequency: source.syncFrequency,
          size_label: source.sizeLabel,
          crawl_subpages: source.crawlSubpages,
          estimated_chunks: source.chunks,
        }),
      });
      const json = (await response.json()) as {
        ok?: boolean;
        mode?: "live_n8n" | "simulation";
        signed?: boolean;
        pendingCallback?: boolean;
        error?: string;
        source?: KnowledgeSource;
        chunks?: KnowledgeChunkPreview[];
      };
      if (!response.ok || !json.ok || !json.source) {
        throw new Error(json.error ?? "Failed to trigger knowledge ingestion.");
      }
      return {
        mode: json.mode ?? "simulation",
        signed: json.signed ?? false,
        pendingCallback: Boolean(json.pendingCallback),
        source: json.source,
        chunks: json.chunks ?? [],
      };
    },
    onMutate: async (source) => {
      await queryClient.cancelQueries({
        queryKey: ["knowledge-sources", workspaceId],
      });
      const prev = queryClient.getQueryData<KnowledgeSource[]>([
        "knowledge-sources",
        workspaceId,
      ]);
      const optimistic: KnowledgeSource = {
        ...source,
        status: "Syncing",
      };
      queryClient.setQueryData<KnowledgeSource[]>(
        ["knowledge-sources", workspaceId],
        (old = []) => [optimistic, ...old]
      );
      return { prev };
    },
    onSuccess: (result, temp) => {
      queryClient.setQueryData<KnowledgeSource[]>(
        ["knowledge-sources", workspaceId],
        (old = []) => {
          const replaced = old.map((s) =>
            s.id === temp.id ? result.source : s
          );
          return replaced.some((s) => s.id === result.source.id)
            ? replaced
            : [result.source, ...replaced];
        }
      );
      if (result.chunks.length > 0) {
        queryClient.setQueryData<Record<string, KnowledgeChunkPreview[]>>(
          ["knowledge-chunks", workspaceId],
          (old = {}) => ({
            ...old,
            [result.source.id]: result.chunks,
          })
        );
      }
      void queryClient.invalidateQueries({
        queryKey: ["knowledge-chunks", workspaceId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["workflow-executions", workspaceId],
      });
      if (result.mode === "simulation") {
        toast.info(
          "Indexed in simulation mode",
          `${result.source.title} (configure N8N_BASE_URL for live ingestion)`
        );
      } else {
        toast.success(
          result.pendingCallback || result.source.status === "Syncing"
            ? "Ingestion dispatched to n8n"
            : "Knowledge source indexed via n8n",
          result.source.title
        );
      }
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["knowledge-sources", workspaceId], ctx.prev);
      }
      void queryClient.invalidateQueries({
        queryKey: ["knowledge-sources", workspaceId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["workflow-executions", workspaceId],
      });
      toast.error(
        "Ingestion failed",
        err instanceof Error ? err.message : "Insufficient permissions."
      );
    },
  });
}

export function useResyncKnowledgeSourceMutation() {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: async ({
      sourceId,
      currentChunks,
    }: {
      sourceId: string;
      currentChunks: number;
    }) => {
      const response = await fetch("/api/n8n/resync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspace_id: workspaceId,
          source_id: sourceId,
          current_chunks: currentChunks,
        }),
      });
      const json = (await response.json()) as {
        ok?: boolean;
        mode?: "live_n8n" | "simulation";
        signed?: boolean;
        error?: string;
        source?: KnowledgeSource;
        chunk_count?: number;
        pendingCallback?: boolean;
      };
      if (!response.ok || !json.ok) {
        throw new Error(json.error ?? "Failed to re-sync knowledge source.");
      }
      return json;
    },
    onMutate: async ({ sourceId }) => {
      await queryClient.cancelQueries({
        queryKey: ["knowledge-sources", workspaceId],
      });
      const prev = queryClient.getQueryData<KnowledgeSource[]>([
        "knowledge-sources",
        workspaceId,
      ]);
      queryClient.setQueryData<KnowledgeSource[]>(
        ["knowledge-sources", workspaceId],
        (old = []) =>
          old.map((s) =>
            s.id === sourceId ? { ...s, status: "Syncing" } : s
          )
      );
      return { prev };
    },
    onSuccess: (data, vars) => {
      queryClient.setQueryData<KnowledgeSource[]>(
        ["knowledge-sources", workspaceId],
        (old = []) =>
          old.map((s) => {
            if (s.id !== vars.sourceId) return s;
            if (data.source) return data.source;
            return {
              ...s,
              status: data.pendingCallback
                ? "Syncing"
                : s.syncFrequency === "Manual"
                ? "Indexed"
                : "Auto-synced",
              chunks: data.chunk_count ?? (s.chunks > 0 ? s.chunks : 48),
              lastSyncedAt: data.pendingCallback ? s.lastSyncedAt : "Just now",
            };
          })
      );
      void queryClient.invalidateQueries({
        queryKey: ["knowledge-chunks", workspaceId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["workflow-executions", workspaceId],
      });
      if (data.mode === "simulation") {
        toast.info(
          "Re-synced in simulation mode",
          "Configure N8N_BASE_URL for live n8n re-sync."
        );
      } else {
        toast.success(
          data.pendingCallback
            ? "Re-sync dispatched to n8n"
            : "Vector embeddings re-synced via n8n"
        );
      }
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["knowledge-sources", workspaceId], ctx.prev);
      }
      void queryClient.invalidateQueries({
        queryKey: ["knowledge-sources", workspaceId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["workflow-executions", workspaceId],
      });
      toast.error(
        "Re-sync failed",
        err instanceof Error ? err.message : "Failed to reach n8n bridge."
      );
    },
  });
}

export function useDeleteKnowledgeSourceMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: (sourceId: string) =>
      deleteKnowledgeSourceMutation(workspaceId, isDemoMode, sourceId),
    onMutate: async (sourceId) => {
      await queryClient.cancelQueries({
        queryKey: ["knowledge-sources", workspaceId],
      });
      const prev = queryClient.getQueryData<KnowledgeSource[]>([
        "knowledge-sources",
        workspaceId,
      ]);
      queryClient.setQueryData<KnowledgeSource[]>(
        ["knowledge-sources", workspaceId],
        (old = []) => old.filter((s) => s.id !== sourceId)
      );
      return { prev };
    },
    onSuccess: () => {
      toast.success("Knowledge source removed");
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["knowledge-sources", workspaceId], ctx.prev);
      }
      toast.error(
        "Remove failed",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useSaveAiPersonaMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: (config: AiPersonaConfig) =>
      saveAgentPersonaMutation(workspaceId, isDemoMode, config),
    onMutate: async (config) => {
      await queryClient.cancelQueries({
        queryKey: ["ai-persona", workspaceId],
      });
      const prev = queryClient.getQueryData<AiPersonaConfig>([
        "ai-persona",
        workspaceId,
      ]);
      queryClient.setQueryData(["ai-persona", workspaceId], config);
      return { prev };
    },
    onSuccess: (_data, config) => {
      toast.success(
        "AI Agent Persona saved",
        `${config.name} · ${config.model} · Top-${config.topK}`
      );
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["ai-persona", workspaceId], ctx.prev);
      }
      toast.error(
        "Failed to save persona",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useToggleWorkflowMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: ({
      workflowId,
      active,
    }: {
      workflowId: string;
      active: boolean;
    }) => toggleWorkflowActiveMutation(workspaceId, isDemoMode, workflowId, active),
    onMutate: async ({ workflowId, active }) => {
      await queryClient.cancelQueries({
        queryKey: ["workflows", workspaceId],
      });
      const prev = queryClient.getQueryData<WorkflowItem[]>([
        "workflows",
        workspaceId,
      ]);
      queryClient.setQueryData<WorkflowItem[]>(
        ["workflows", workspaceId],
        (old = []) =>
          old.map((w) => (w.id === workflowId ? { ...w, active } : w))
      );
      return { prev };
    },
    onSuccess: (_data, vars) => {
      toast.success(
        vars.active ? "Workflow activated" : "Workflow paused"
      );
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["workflows", workspaceId], ctx.prev);
      }
      toast.error(
        "Workflow toggle failed",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useCreateWorkflowMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: (wf: WorkflowItem) =>
      createWorkflowMutation(workspaceId, isDemoMode, wf),
    onMutate: async (wf) => {
      await queryClient.cancelQueries({
        queryKey: ["workflows", workspaceId],
      });
      const prev = queryClient.getQueryData<WorkflowItem[]>([
        "workflows",
        workspaceId,
      ]);
      queryClient.setQueryData<WorkflowItem[]>(
        ["workflows", workspaceId],
        (old = []) => [wf, ...old]
      );
      return { prev };
    },
    onSuccess: (created, temp) => {
      queryClient.setQueryData<WorkflowItem[]>(
        ["workflows", workspaceId],
        (old = []) => old.map((w) => (w.id === temp.id ? created : w))
      );
      toast.success("Workflow created", created.name);
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["workflows", workspaceId], ctx.prev);
      }
      toast.error(
        "Failed to create workflow",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useUpdateWorkflowConfigMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: (wf: WorkflowItem) =>
      updateWorkflowConfigMutation(workspaceId, isDemoMode, wf),
    onMutate: async (wf) => {
      await queryClient.cancelQueries({
        queryKey: ["workflows", workspaceId],
      });
      const prev = queryClient.getQueryData<WorkflowItem[]>([
        "workflows",
        workspaceId,
      ]);
      queryClient.setQueryData<WorkflowItem[]>(
        ["workflows", workspaceId],
        (old = []) => old.map((w) => (w.id === wf.id ? wf : w))
      );
      return { prev };
    },
    onSuccess: (_data, wf) => {
      toast.success("Workflow configuration saved", wf.name);
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["workflows", workspaceId], ctx.prev);
      }
      toast.error(
        "Failed to save workflow",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useInsertWorkflowExecutionMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: ({
      log,
      currentRunsLast30d,
    }: {
      log: WorkflowExecutionLog;
      currentRunsLast30d: number;
    }) =>
      insertWorkflowExecutionLogMutation(
        workspaceId,
        isDemoMode,
        log,
        currentRunsLast30d
      ),
    onMutate: async ({ log }) => {
      await queryClient.cancelQueries({
        queryKey: ["workflow-executions", workspaceId],
      });
      const prevLogs = queryClient.getQueryData<WorkflowExecutionLog[]>([
        "workflow-executions",
        workspaceId,
      ]);
      queryClient.setQueryData<WorkflowExecutionLog[]>(
        ["workflow-executions", workspaceId],
        (old = []) => [log, ...old]
      );
      queryClient.setQueryData<WorkflowItem[]>(
        ["workflows", workspaceId],
        (old = []) =>
          old.map((w) =>
            w.id === log.workflowId
              ? {
                  ...w,
                  runsLast30d: w.runsLast30d + 1,
                  runsToday: w.runsToday + 1,
                  lastRunAt: "Just now",
                }
              : w
          )
      );
      return { prevLogs };
    },
    onSuccess: (created, vars) => {
      queryClient.setQueryData<WorkflowExecutionLog[]>(
        ["workflow-executions", workspaceId],
        (old = []) => old.map((l) => (l.id === vars.log.id ? created : l))
      );
      toast.success("Execution logged", vars.log.workflowName);
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prevLogs) {
        queryClient.setQueryData(
          ["workflow-executions", workspaceId],
          ctx.prevLogs
        );
      }
      toast.error(
        "Execution trigger failed",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useSaveSlackRoutingMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: (mapping: SlackChannelMapping) =>
      saveSlackRoutingMutation(workspaceId, isDemoMode, mapping),
    onSuccess: (saved) => {
      queryClient.setQueryData<{
        slackMappings: SlackChannelMapping[];
        integrations: unknown[];
      }>(["integrations", workspaceId], (old) => {
        if (!old) return old;
        const exists = old.slackMappings.some((m) => m.id === saved.id);
        return {
          ...old,
          slackMappings: exists
            ? old.slackMappings.map((m) => (m.id === saved.id ? saved : m))
            : [saved, ...old.slackMappings],
        };
      });
      void queryClient.invalidateQueries({
        queryKey: ["integrations", workspaceId],
      });
      toast.success("Slack route saved", saved.slackChannel);
    },
    onError: (err) => {
      toast.error(
        "Failed to save Slack route",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useToggleSlackRoutingMutation() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: ({
      routingId,
      active,
    }: {
      routingId: string;
      active: boolean;
    }) => toggleSlackRoutingMutation(workspaceId, isDemoMode, routingId, active),
    onMutate: async ({ routingId, active }) => {
      await queryClient.cancelQueries({
        queryKey: ["integrations", workspaceId],
      });
      const prev = queryClient.getQueryData<{
        slackMappings: SlackChannelMapping[];
        integrations: unknown[];
      }>(["integrations", workspaceId]);
      queryClient.setQueryData<{
        slackMappings: SlackChannelMapping[];
        integrations: unknown[];
      }>(["integrations", workspaceId], (old) =>
        old
          ? {
              ...old,
              slackMappings: old.slackMappings.map((m) =>
                m.id === routingId ? { ...m, active } : m
              ),
            }
          : old
      );
      return { prev };
    },
    onSuccess: (_data, vars) => {
      toast.success(
        vars.active ? "Slack route enabled" : "Slack route paused"
      );
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["integrations", workspaceId], ctx.prev);
      }
      toast.error(
        "Failed to toggle Slack route",
        err instanceof Error ? err.message : "Database error."
      );
    },
  });
}

export function useInviteTeamMemberMutation() {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: async (input: {
      name: string;
      email: string;
      department: string;
      role: TeamRole;
      moduleAccess: ModulePermission[];
    }) => {
      const res = await inviteWorkspaceMemberAction({
        workspaceId,
        ...input,
      });
      if (!res.ok || !res.data) {
        throw new Error(res.error ?? "Failed to invite team member.");
      }
      return res.data;
    },
    onSuccess: (created) => {
      queryClient.setQueryData<TeamMember[]>(
        ["team-members", workspaceId],
        (old = []) => [created, ...old]
      );
      toast.success("Invitation sent", `${created.email} added as ${created.role}.`);
    },
    onError: (err) => {
      toast.error(
        "Invite failed",
        err instanceof Error ? err.message : "Unable to invite member."
      );
    },
  });
}

export function useUpdateTeamMemberMutation() {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: async (input: {
      memberId: string;
      role: TeamRole;
      department: string;
      moduleAccess: ModulePermission[];
    }) => {
      const res = await updateWorkspaceMemberAction({
        workspaceId,
        ...input,
      });
      if (!res.ok) {
        throw new Error(res.error ?? "Failed to update team member.");
      }
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({
        queryKey: ["team-members", workspaceId],
      });
      const prev = queryClient.getQueryData<TeamMember[]>([
        "team-members",
        workspaceId,
      ]);
      queryClient.setQueryData<TeamMember[]>(
        ["team-members", workspaceId],
        (old = []) =>
          old.map((m) =>
            m.id === input.memberId
              ? {
                  ...m,
                  role: input.role,
                  department: input.department,
                  moduleAccess: input.moduleAccess,
                }
              : m
          )
      );
      return { prev };
    },
    onSuccess: () => {
      toast.success("Team member permissions updated");
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["team-members", workspaceId], ctx.prev);
      }
      toast.error(
        "Update failed",
        err instanceof Error ? err.message : "Admin permission required."
      );
    },
  });
}

export function useRemoveTeamMemberMutation() {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: async (memberId: string) => {
      const res = await removeWorkspaceMemberAction(workspaceId, memberId);
      if (!res.ok) throw new Error(res.error ?? "Failed to remove member.");
    },
    onMutate: async (memberId) => {
      await queryClient.cancelQueries({
        queryKey: ["team-members", workspaceId],
      });
      const prev = queryClient.getQueryData<TeamMember[]>([
        "team-members",
        workspaceId,
      ]);
      queryClient.setQueryData<TeamMember[]>(
        ["team-members", workspaceId],
        (old = []) => old.filter((m) => m.id !== memberId)
      );
      return { prev };
    },
    onSuccess: () => {
      toast.success("Workspace access revoked");
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["team-members", workspaceId], ctx.prev);
      }
      toast.error(
        "Revoke failed",
        err instanceof Error ? err.message : "Admin permission required."
      );
    },
  });
}

export function useUpdateBillingPlanMutation() {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: async (input: {
      planName: string;
      billingCycle: "Monthly" | "Annual";
      monthlyPriceUsd: number;
      aiQueriesLimit: number;
      knowledgeChunksLimit: number;
      slackSeatsLimit: number;
      n8nExecutionsLimit: number;
      seatsLimit: number;
    }) => {
      const res = await updateBillingPlanAction({ workspaceId, ...input });
      if (!res.ok) throw new Error(res.error ?? "Failed to update plan.");
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({
        queryKey: ["billing-summary", workspaceId],
      });
      const prev = queryClient.getQueryData<BillingSummary>([
        "billing-summary",
        workspaceId,
      ]);
      queryClient.setQueryData<BillingSummary>(
        ["billing-summary", workspaceId],
        (old) =>
          old
            ? {
                ...old,
                planName: input.planName,
                billingCycle: input.billingCycle,
                monthlyPriceUsd: input.monthlyPriceUsd,
                aiQueriesLimit: input.aiQueriesLimit,
                knowledgeChunksLimit: input.knowledgeChunksLimit,
                slackSeatsLimit: input.slackSeatsLimit,
                n8nExecutionsLimit: input.n8nExecutionsLimit,
                seatsLimit: input.seatsLimit,
              }
            : old
      );
      return { prev };
    },
    onSuccess: (_data, vars) => {
      toast.success(
        `Switched to ${vars.planName}`,
        `${vars.billingCycle} billing cycle updated.`
      );
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["billing-summary", workspaceId], ctx.prev);
      }
      toast.error(
        "Plan change failed",
        err instanceof Error ? err.message : "Admin permission required."
      );
    },
  });
}

export function useUpdateBillingPaymentMutation() {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: async (input: {
      cardBrand: string;
      cardLast4: string;
      cardExpiry: string;
      billingEmail: string;
    }) => {
      const res = await updateBillingPaymentAction({ workspaceId, ...input });
      if (!res.ok)
        throw new Error(res.error ?? "Failed to update payment method.");
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({
        queryKey: ["billing-summary", workspaceId],
      });
      const prev = queryClient.getQueryData<BillingSummary>([
        "billing-summary",
        workspaceId,
      ]);
      queryClient.setQueryData<BillingSummary>(
        ["billing-summary", workspaceId],
        (old) =>
          old
            ? {
                ...old,
                paymentMethodBrand: input.cardBrand,
                paymentMethodLast4: input.cardLast4,
                paymentMethodExpiry: input.cardExpiry,
                billingEmail: input.billingEmail,
              }
            : old
      );
      return { prev };
    },
    onSuccess: () => {
      toast.success("Payment method updated");
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["billing-summary", workspaceId], ctx.prev);
      }
      toast.error(
        "Payment update failed",
        err instanceof Error ? err.message : "Admin permission required."
      );
    },
  });
}

export function useSaveWorkspaceSettingsMutation() {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: async (input: {
      nextSettings: WorkspaceSettings;
      themePreference: "light" | "dark" | "system";
    }) => {
      const res = await saveWorkspaceSettingsAction({
        workspaceId,
        workspaceName: input.nextSettings.workspaceName,
        industryVertical: input.nextSettings.industryVertical,
        timezone: input.nextSettings.timezone,
        aiDefaultTone: input.nextSettings.aiDefaultTone,
        themePreference: input.themePreference,
        autoSyncDailyViaN8n: input.nextSettings.autoSyncDailyViaN8n,
        piiRedactionEnabled: input.nextSettings.piiRedactionEnabled,
        autoCrmSyncEnabled: input.nextSettings.autoCrmSyncEnabled,
        require2faForAdmins: input.nextSettings.require2faForAdmins,
        sessionTimeoutMinutes: input.nextSettings.sessionTimeoutMinutes,
        llmProvider: input.nextSettings.llmProvider,
        defaultModel: input.nextSettings.defaultModel,
        byokOpenAiKey: input.nextSettings.byokOpenAiKey,
        byokAnthropicKey: input.nextSettings.byokAnthropicKey,
        n8nBaseUrl: input.nextSettings.n8nBaseUrl,
        n8nIngestionWebhookUrl: input.nextSettings.n8nIngestionWebhookUrl,
        n8nChatWebhookUrl: input.nextSettings.n8nChatWebhookUrl,
        n8nResyncWebhookUrl: input.nextSettings.n8nResyncWebhookUrl,
      });
      if (!res.ok) throw new Error(res.error ?? "Failed to save settings.");
    },
    onMutate: async ({ nextSettings }) => {
      await queryClient.cancelQueries({
        queryKey: ["workspace-settings", workspaceId],
      });
      const prev = queryClient.getQueryData<WorkspaceSettings>([
        "workspace-settings",
        workspaceId,
      ]);
      queryClient.setQueryData(
        ["workspace-settings", workspaceId],
        nextSettings
      );
      return { prev };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["workspace-settings", workspaceId],
      });
      toast.success("Workspace settings saved");
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["workspace-settings", workspaceId], ctx.prev);
      }
      toast.error(
        "Failed to save settings",
        err instanceof Error ? err.message : "Admin permission required."
      );
    },
  });
}

export function useCreateApiKeyMutation() {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: async (input: {
      name: string;
      scope: WorkspaceApiKey["scope"];
    }) => {
      const res = await createWorkspaceApiKeyAction({
        workspaceId,
        ...input,
      });
      if (!res.ok || !res.data) {
        throw new Error(res.error ?? "Failed to create API key.");
      }
      return res.data;
    },
    onSuccess: (created) => {
      queryClient.setQueryData<WorkspaceApiKey[]>(
        ["workspace-api-keys", workspaceId],
        (old = []) => [created, ...old]
      );
      toast.success("API key generated", `${created.name} (${created.prefix}...)`);
    },
    onError: (err) => {
      toast.error(
        "Failed to generate API key",
        err instanceof Error ? err.message : "Admin permission required."
      );
    },
  });
}

export function useRevokeApiKeyMutation() {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: async (keyId: string) => {
      const res = await revokeWorkspaceApiKeyAction(workspaceId, keyId);
      if (!res.ok) throw new Error(res.error ?? "Failed to revoke API key.");
    },
    onMutate: async (keyId) => {
      await queryClient.cancelQueries({
        queryKey: ["workspace-api-keys", workspaceId],
      });
      const prev = queryClient.getQueryData<WorkspaceApiKey[]>([
        "workspace-api-keys",
        workspaceId,
      ]);
      queryClient.setQueryData<WorkspaceApiKey[]>(
        ["workspace-api-keys", workspaceId],
        (old = []) => old.filter((k) => k.id !== keyId)
      );
      return { prev };
    },
    onSuccess: () => {
      toast.success("API key revoked");
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["workspace-api-keys", workspaceId], ctx.prev);
      }
      toast.error(
        "Revoke failed",
        err instanceof Error ? err.message : "Admin permission required."
      );
    },
  });
}

export function useDeployAiPersonaMutation() {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: async (config: AiPersonaConfig) => {
      const res = await deployPersonaToSlackAction({
        workspaceId,
        config,
      });
      if (!res.ok) {
        throw new Error(res.error ?? "Failed to deploy persona to Slack.");
      }
      return res;
    },
    onSuccess: (res, config) => {
      queryClient.setQueryData(["ai-persona", workspaceId], config);
      void queryClient.invalidateQueries({
        queryKey: ["workflow-executions", workspaceId],
      });
      toast.success(
        "Deployed persona to Slack",
        `${config.name} -> ${res.channel} (${config.model})`
      );
    },
    onError: (err) => {
      toast.error(
        "Deployment failed",
        err instanceof Error ? err.message : "Permission denied."
      );
    },
  });
}

export interface PlaygroundQueryOutput {
  mode: "live_n8n" | "simulation";
  signed?: boolean;
  targetUrl?: string | null;
  logId?: string | null;
  warning?: string | null;
  replyMarkdown: string;
  confidence: number;
  latencyMs: number;
  tokensUsed: number;
  triggeredAction: string | null;
  triggeredActions: string[];
  citations: RagCitation[];
  retrievedChunks: KnowledgeChunkPreview[];
  payload: Record<string, unknown>;
}

export function usePlaygroundQueryMutation() {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: async (input: {
      prompt: string;
      presetLabel?: string;
      history?: Array<{ role: "user" | "assistant" | "ai"; content: string }>;
      overrides?: Partial<AiPersonaConfig>;
    }): Promise<PlaygroundQueryOutput> => {
      const response = await fetch("/api/n8n/playground", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspace_id: workspaceId,
          prompt: input.prompt,
          preset_label: input.presetLabel,
          history: input.history,
          overrides: input.overrides
            ? {
                name: input.overrides.name,
                tone: input.overrides.tone,
                model: input.overrides.model,
                systemPrompt: input.overrides.systemPrompt,
                temperature: input.overrides.temperature,
                topK: input.overrides.topK,
                confidenceThreshold: input.overrides.confidenceThreshold,
                requireCitation: input.overrides.requireCitation,
                strictFallback: input.overrides.strictFallback,
                slackAlertChannel: input.overrides.slackAlertChannel,
                crmSyncEnabled: input.overrides.crmSyncEnabled,
                sourceScopes: input.overrides.sourceScopes,
              }
            : undefined,
        }),
      });
      const json = (await response.json()) as {
        ok?: boolean;
        error?: string;
        error_message?: string;
        mode?: "live_n8n" | "simulation";
        signed?: boolean;
        target_url?: string | null;
        log_id?: string | null;
        warning?: string | null;
        reply_markdown?: string;
        confidence?: number;
        latency_ms?: number;
        tokens_used?: number;
        triggered_action?: string | null;
        triggered_actions?: string[];
        citations?: RagCitation[];
        retrieved_chunks?: KnowledgeChunkPreview[];
        debug_payload?: Record<string, unknown>;
      };
      if (!response.ok || !json.ok) {
        throw new Error(
          json.error ?? json.error_message ?? "Playground query failed."
        );
      }
      return {
        mode: json.mode ?? "simulation",
        signed: json.signed ?? false,
        targetUrl: json.target_url ?? null,
        logId: json.log_id ?? null,
        warning: json.warning ?? null,
        replyMarkdown: json.reply_markdown ?? "",
        confidence: json.confidence ?? 0.9,
        latencyMs: json.latency_ms ?? 320,
        tokensUsed: json.tokens_used ?? 240,
        triggeredAction: json.triggered_action ?? null,
        triggeredActions: json.triggered_actions ?? [],
        citations: json.citations ?? [],
        retrievedChunks: json.retrieved_chunks ?? [],
        payload: json.debug_payload ?? {},
      };
    },
    onSuccess: (res) => {
      void queryClient.invalidateQueries({
        queryKey: ["workflow-executions", workspaceId],
      });
      if (res.mode === "simulation") {
        toast.info(
          "Playground ran in simulation mode",
          res.warning ??
            "No live n8n playground webhook is configured; showing local RAG simulation."
        );
      } else if (res.warning) {
        toast.info("Live n8n query completed", res.warning);
      }
    },
    onError: (err) => {
      void queryClient.invalidateQueries({
        queryKey: ["workflow-executions", workspaceId],
      });
      toast.error(
        "Playground execution failed",
        err instanceof Error ? err.message : "Unable to run RAG query."
      );
    },
  });
}

export function useTestN8nWebhookMutation() {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();

  return useMutation({
    mutationFn: async (input: {
      workflowId?: string;
      endpointName?: string;
      webhookUrl?: string;
      triggerSource?: string;
      payload?: Record<string, unknown>;
    }) => {
      const response = await fetch("/api/n8n/test-webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspace_id: workspaceId,
          workflow_id: input.workflowId,
          endpoint_name: input.endpointName,
          webhook_url: input.webhookUrl,
          trigger_source: input.triggerSource,
          payload: input.payload,
        }),
      });
      const json = (await response.json()) as {
        ok?: boolean;
        error?: string;
        error_message?: string | null;
        mode?: "live_n8n" | "simulation";
        signed?: boolean;
        http_status?: number;
        duration_ms?: number;
        target_url?: string | null;
        response_payload?: Record<string, unknown>;
        log_id?: string | null;
        workflow_id?: string | null;
        warning?: string | null;
      };
      if (!response.ok || !json.ok) {
        throw new Error(
          json.error ?? json.error_message ?? "Webhook test failed."
        );
      }
      return json;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["workflow-executions", workspaceId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["workflows", workspaceId],
      });
    },
    onError: (err) => {
      toast.error(
        "Webhook test failed",
        err instanceof Error ? err.message : "Unable to reach n8n endpoint."
      );
    },
  });
}
