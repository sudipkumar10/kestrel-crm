"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useUiStore } from "@/stores/ui-store";
import { createClient } from "@/lib/supabase/client";
import {
  clearActiveWorkspaceAction,
  switchActiveWorkspaceAction,
} from "@/app/actions/workspace";
import type { WorkspaceContextData } from "@/lib/workspace-context";

interface WorkspaceContextValue extends WorkspaceContextData {
  switchingWorkspaceId: string | null;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  signOut: () => Promise<{ demoMode: boolean }>;
}

const WorkspaceReactContext =
  React.createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  initialContext,
  children,
}: {
  initialContext: WorkspaceContextData;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);
  const [switchingWorkspaceId, setSwitchingWorkspaceId] = React.useState<
    string | null
  >(null);

  const serverWorkspaceId = initialContext.activeWorkspace?.workspaceId ?? "";

  React.useEffect(() => {
    if (serverWorkspaceId && serverWorkspaceId !== activeWorkspaceId) {
      setActiveWorkspaceId(serverWorkspaceId);
    }
  }, [serverWorkspaceId, activeWorkspaceId, setActiveWorkspaceId]);

  const switchWorkspace = React.useCallback(
    async (workspaceId: string) => {
      if (!workspaceId) return;
      setSwitchingWorkspaceId(workspaceId);
      setActiveWorkspaceId(workspaceId);
      try {
        await switchActiveWorkspaceAction(workspaceId);
        router.refresh();
      } finally {
        setSwitchingWorkspaceId(null);
      }
    },
    [router, setActiveWorkspaceId]
  );

  const signOut = React.useCallback(async () => {
    if (initialContext.isDemoMode) {
      return { demoMode: true };
    }
    const supabase = createClient();
    await supabase.auth.signOut();
    try {
      await clearActiveWorkspaceAction();
    } catch {
      // Non-fatal cookie cleanup
    }
    setActiveWorkspaceId("");
    router.push("/login");
    router.refresh();
    return { demoMode: false };
  }, [initialContext.isDemoMode, router, setActiveWorkspaceId]);

  const value = React.useMemo<WorkspaceContextValue>(
    () => ({
      ...initialContext,
      switchingWorkspaceId,
      switchWorkspace,
      signOut,
    }),
    [initialContext, switchingWorkspaceId, switchWorkspace, signOut]
  );

  return (
    <WorkspaceReactContext.Provider value={value}>
      {children}
    </WorkspaceReactContext.Provider>
  );
}

export function useWorkspaceContext(): WorkspaceContextValue {
  const ctx = React.useContext(WorkspaceReactContext);
  if (!ctx) {
    throw new Error(
      "useWorkspaceContext must be used inside <WorkspaceProvider>"
    );
  }
  return ctx;
}
