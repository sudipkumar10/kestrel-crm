"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import {
  isLiveSupabaseWorkspace,
  mapKnowledgeSourceRowToUi,
} from "@/lib/crm/mappers";
import type { KnowledgeSource } from "@/types/crm";
import type { KnowledgeSourceRow } from "@/types/database";

export function useKnowledgeRealtime(workspaceId: string, isDemoMode: boolean) {
  const queryClient = useQueryClient();

  React.useEffect(() => {
    if (!isLiveSupabaseWorkspace(workspaceId, isDemoMode)) {
      return;
    }

    const supabase = createClient();
    const channel = supabase
      .channel(`kestrel-knowledge-${workspaceId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "knowledge_sources",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const oldRow = payload.old as { id?: string };
            if (oldRow?.id) {
              queryClient.setQueryData<KnowledgeSource[]>(
                ["knowledge-sources", workspaceId],
                (prev = []) => prev.filter((s) => s.id !== oldRow.id)
              );
            }
            void queryClient.invalidateQueries({
              queryKey: ["knowledge-chunks", workspaceId],
            });
            return;
          }

          const updated = mapKnowledgeSourceRowToUi(
            payload.new as KnowledgeSourceRow
          );
          queryClient.setQueryData<KnowledgeSource[]>(
            ["knowledge-sources", workspaceId],
            (prev) => {
              if (!prev) return [updated];
              const exists = prev.some((s) => s.id === updated.id);
              return exists
                ? prev.map((s) => (s.id === updated.id ? updated : s))
                : [updated, ...prev];
            }
          );

          if (updated.status === "Indexed" || updated.status === "Auto-synced") {
            void queryClient.invalidateQueries({
              queryKey: ["knowledge-chunks", workspaceId],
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
          event: "INSERT",
          schema: "public",
          table: "n8n_execution_logs",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: ["workflow-executions", workspaceId],
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [workspaceId, isDemoMode, queryClient]);
}
