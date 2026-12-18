"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import {
  formatRelativeTime,
  isLiveSupabaseWorkspace,
  mapMessageRowToUi,
} from "@/lib/crm/mappers";
import type { ConversationThread, InboxBucket } from "@/types/crm";
import type { ConversationRow, MessageRow } from "@/types/database";

function mapStatusAndBucket(row: ConversationRow): {
  status: ConversationThread["status"];
  bucket: InboxBucket;
} {
  if (row.status === "escalated_slack") {
    return { status: "Needs Escalation", bucket: "Escalated to Slack" };
  }
  if (row.status === "pending_handoff") {
    return { status: "Human Assigned", bucket: "Pending Hand-off" };
  }
  if (row.status === "resolved") {
    return { status: "Resolved", bucket: "AI Handled" };
  }
  return {
    status: row.ai_paused ? "Human Assigned" : "AI Active",
    bucket: "AI Handled",
  };
}

export function useInboxRealtime(workspaceId: string, isDemoMode: boolean) {
  const queryClient = useQueryClient();

  React.useEffect(() => {
    if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
      return;
    }

    const supabase = createClient();
    const channel = supabase
      .channel(`kestrel-inbox-${workspaceId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          const row = payload.new as MessageRow;
          const mappedMsg = mapMessageRowToUi(row);
          let threadFound = false;

          queryClient.setQueryData<ConversationThread[]>(
            ["conversations", workspaceId],
            (prev) => {
              if (!prev) return prev;
              return prev.map((thread) => {
                if (thread.id !== row.conversation_id) return thread;
                threadFound = true;
                if (thread.messages.some((m) => m.id === mappedMsg.id)) {
                  return thread;
                }
                return {
                  ...thread,
                  updatedAt: "Just now",
                  unread: row.sender_role === "user" ? true : thread.unread,
                  messages: [...thread.messages, mappedMsg],
                };
              });
            }
          );

          if (!threadFound) {
            void queryClient.invalidateQueries({
              queryKey: ["conversations", workspaceId],
            });
          }
          void queryClient.invalidateQueries({
            queryKey: ["workspace-notifications", workspaceId],
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversations",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT" || payload.eventType === "DELETE") {
            void queryClient.invalidateQueries({
              queryKey: ["conversations", workspaceId],
            });
            void queryClient.invalidateQueries({
              queryKey: ["dashboard-metrics", workspaceId],
            });
            return;
          }

          const updated = payload.new as ConversationRow;
          const { status, bucket } = mapStatusAndBucket(updated);
          queryClient.setQueryData<ConversationThread[]>(
            ["conversations", workspaceId],
            (prev) => {
              if (!prev) return prev;
              return prev.map((thread) =>
                thread.id === updated.id
                  ? {
                      ...thread,
                      aiPaused: updated.ai_paused,
                      status,
                      inboxBucket: bucket,
                      slackChannel: updated.slack_channel ?? thread.slackChannel,
                      unread: updated.unread,
                      confidence: Number(updated.confidence_score ?? thread.confidence),
                      updatedAt: formatRelativeTime(updated.last_message_at),
                    }
                  : thread
              );
            }
          );
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [workspaceId, isDemoMode, queryClient]);
}
