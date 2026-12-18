"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ThemeMode, ThemePreference } from "@/types/crm";

export type CrmModalType = "none" | "new-lead" | "new-deal" | "new-task";

interface UiState {
  theme: ThemeMode;
  themePreference: ThemePreference;
  sidebarCollapsed: boolean;
  mobileSidebarOpen: boolean;
  activeWorkspaceId: string;
  globalSearchQuery: string;
  searchDialogOpen: boolean;
  addSourceDialogOpen: boolean;
  notificationsDrawerOpen: boolean;
  dateRange: "7d" | "30d" | "90d";
  selectedInboxThreadId: string;
  dealsViewMode: "kanban" | "table";
  activeCrmModal: CrmModalType;
  contactsFilterDrawerOpen: boolean;
  dealsFilterDrawerOpen: boolean;
  selectedKnowledgeSourceId: string | null;
  playgroundPresetId: string;
  playgroundDebugView: boolean;
  activeSourceScopeFilters: string[];
  selectedWorkflowId: string | null;
  selectedWorkflowDrawerMode: "none" | "edit" | "runs";
  selectedExecutionLogId: string | null;
  webhookTestEndpointId: string | null;
  editingSlackMappingId: string | null;
  configuringIntegrationId: string | null;
  inviteMemberModalOpen: boolean;
  editingTeamMemberId: string | null;
  roleMatrixModalOpen: boolean;
  apiKeyModalOpen: boolean;
  setTheme: (theme: ThemeMode) => void;
  setThemePreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;
  setMobileSidebarOpen: (open: boolean) => void;
  setActiveWorkspaceId: (id: string) => void;
  setGlobalSearchQuery: (q: string) => void;
  setSearchDialogOpen: (open: boolean) => void;
  setAddSourceDialogOpen: (open: boolean) => void;
  setNotificationsDrawerOpen: (open: boolean) => void;
  setDateRange: (range: "7d" | "30d" | "90d") => void;
  setSelectedInboxThreadId: (id: string) => void;
  setDealsViewMode: (mode: "kanban" | "table") => void;
  setActiveCrmModal: (modal: CrmModalType) => void;
  setContactsFilterDrawerOpen: (open: boolean) => void;
  setDealsFilterDrawerOpen: (open: boolean) => void;
  setSelectedKnowledgeSourceId: (id: string | null) => void;
  setPlaygroundPresetId: (id: string) => void;
  setPlaygroundDebugView: (open: boolean) => void;
  setActiveSourceScopeFilters: (ids: string[]) => void;
  toggleSourceScopeFilter: (id: string) => void;
  openWorkflowDrawer: (id: string, mode: "edit" | "runs") => void;
  closeWorkflowDrawer: () => void;
  setSelectedExecutionLogId: (id: string | null) => void;
  setWebhookTestEndpointId: (id: string | null) => void;
  setEditingSlackMappingId: (id: string | null) => void;
  setConfiguringIntegrationId: (id: string | null) => void;
  setInviteMemberModalOpen: (open: boolean) => void;
  setEditingTeamMemberId: (id: string | null) => void;
  setRoleMatrixModalOpen: (open: boolean) => void;
  setApiKeyModalOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: "light",
      themePreference: "light",
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      activeWorkspaceId: "ws-na-ent",
      globalSearchQuery: "",
      searchDialogOpen: false,
      addSourceDialogOpen: false,
      notificationsDrawerOpen: false,
      dateRange: "30d",
      selectedInboxThreadId: "thr-301",
      dealsViewMode: "kanban",
      activeCrmModal: "none",
      contactsFilterDrawerOpen: false,
      dealsFilterDrawerOpen: false,
      selectedKnowledgeSourceId: null,
      playgroundPresetId: "preset-pricing",
      playgroundDebugView: false,
      activeSourceScopeFilters: ["kb-01", "kb-02", "kb-03", "kb-04", "kb-05"],
      selectedWorkflowId: null,
      selectedWorkflowDrawerMode: "none",
      selectedExecutionLogId: null,
      webhookTestEndpointId: null,
      editingSlackMappingId: null,
      configuringIntegrationId: null,
      inviteMemberModalOpen: false,
      editingTeamMemberId: null,
      roleMatrixModalOpen: false,
      apiKeyModalOpen: false,
      setTheme: (theme) => set({ theme, themePreference: theme }),
      setThemePreference: (themePreference) =>
        set((state) => {
          if (themePreference === "light" || themePreference === "dark") {
            return { themePreference, theme: themePreference };
          }
          const prefersDark =
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-color-scheme: dark)").matches;
          return {
            themePreference: "system",
            theme: prefersDark ? "dark" : state.theme === "dark" ? "dark" : "light",
          };
        }),
      toggleTheme: () =>
        set((state) => {
          const next = state.theme === "light" ? "dark" : "light";
          return { theme: next, themePreference: next };
        }),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      toggleSidebarCollapsed: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setMobileSidebarOpen: (mobileSidebarOpen) => set({ mobileSidebarOpen }),
      setActiveWorkspaceId: (activeWorkspaceId) => set({ activeWorkspaceId }),
      setGlobalSearchQuery: (globalSearchQuery) => set({ globalSearchQuery }),
      setSearchDialogOpen: (searchDialogOpen) => set({ searchDialogOpen }),
      setAddSourceDialogOpen: (addSourceDialogOpen) =>
        set({ addSourceDialogOpen }),
      setNotificationsDrawerOpen: (notificationsDrawerOpen) =>
        set({ notificationsDrawerOpen }),
      setDateRange: (dateRange) => set({ dateRange }),
      setSelectedInboxThreadId: (selectedInboxThreadId) =>
        set({ selectedInboxThreadId }),
      setDealsViewMode: (dealsViewMode) => set({ dealsViewMode }),
      setActiveCrmModal: (activeCrmModal) => set({ activeCrmModal }),
      setContactsFilterDrawerOpen: (contactsFilterDrawerOpen) =>
        set({ contactsFilterDrawerOpen }),
      setDealsFilterDrawerOpen: (dealsFilterDrawerOpen) =>
        set({ dealsFilterDrawerOpen }),
      setSelectedKnowledgeSourceId: (selectedKnowledgeSourceId) =>
        set({ selectedKnowledgeSourceId }),
      setPlaygroundPresetId: (playgroundPresetId) => set({ playgroundPresetId }),
      setPlaygroundDebugView: (playgroundDebugView) =>
        set({ playgroundDebugView }),
      setActiveSourceScopeFilters: (activeSourceScopeFilters) =>
        set({ activeSourceScopeFilters }),
      toggleSourceScopeFilter: (id) =>
        set((state) => ({
          activeSourceScopeFilters: state.activeSourceScopeFilters.includes(id)
            ? state.activeSourceScopeFilters.filter((x) => x !== id)
            : [...state.activeSourceScopeFilters, id],
        })),
      openWorkflowDrawer: (id, mode) =>
        set({ selectedWorkflowId: id, selectedWorkflowDrawerMode: mode }),
      closeWorkflowDrawer: () =>
        set({ selectedWorkflowId: null, selectedWorkflowDrawerMode: "none" }),
      setSelectedExecutionLogId: (selectedExecutionLogId) =>
        set({ selectedExecutionLogId }),
      setWebhookTestEndpointId: (webhookTestEndpointId) =>
        set({ webhookTestEndpointId }),
      setEditingSlackMappingId: (editingSlackMappingId) =>
        set({ editingSlackMappingId }),
      setConfiguringIntegrationId: (configuringIntegrationId) =>
        set({ configuringIntegrationId }),
      setInviteMemberModalOpen: (inviteMemberModalOpen) =>
        set({ inviteMemberModalOpen }),
      setEditingTeamMemberId: (editingTeamMemberId) =>
        set({ editingTeamMemberId }),
      setRoleMatrixModalOpen: (roleMatrixModalOpen) =>
        set({ roleMatrixModalOpen }),
      setApiKeyModalOpen: (apiKeyModalOpen) => set({ apiKeyModalOpen }),
    }),
    {
      name: "kestrel-crm-ui-state",
      partialize: (state) => ({
        theme: state.theme,
        themePreference: state.themePreference,
        sidebarCollapsed: state.sidebarCollapsed,
        activeWorkspaceId: state.activeWorkspaceId,
        dateRange: state.dateRange,
        dealsViewMode: state.dealsViewMode,
      }),
    }
  )
);
