"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Bell,
  BookOpen,
  CheckCheck,
  FileText,
  Globe,
  Inbox,
  Kanban,
  Search,
  Users,
  Workflow,
  X,
} from "lucide-react";
import { useUiStore } from "@/stores/ui-store";
import { ALL_NAV_ITEMS } from "@/lib/navigation";
import {
  useContacts,
  useConversations,
  useDeals,
  useKnowledgeSources,
  useNotifications,
  useWorkflows,
} from "@/hooks/use-crm-data";
import {
  useActiveWorkspaceKey,
  useIngestKnowledgeSourceMutation,
} from "@/hooks/use-crm-mutations";
import type {
  KnowledgeSource,
  KnowledgeSourceType,
  WorkspaceNotification,
} from "@/types/crm";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function CommandModals() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();
  const ingestMutation = useIngestKnowledgeSourceMutation();

  const searchDialogOpen = useUiStore((s) => s.searchDialogOpen);
  const setSearchDialogOpen = useUiStore((s) => s.setSearchDialogOpen);
  const addSourceDialogOpen = useUiStore((s) => s.addSourceDialogOpen);
  const setAddSourceDialogOpen = useUiStore((s) => s.setAddSourceDialogOpen);
  const notificationsDrawerOpen = useUiStore(
    (s) => s.notificationsDrawerOpen
  );
  const setNotificationsDrawerOpen = useUiStore(
    (s) => s.setNotificationsDrawerOpen
  );
  const setSelectedInboxThreadId = useUiStore(
    (s) => s.setSelectedInboxThreadId
  );

  const [query, setQuery] = React.useState("");
  const { data: contacts } = useContacts();
  const { data: deals } = useDeals();
  const { data: threads } = useConversations();
  const { data: sources } = useKnowledgeSources();
  const { data: workflows } = useWorkflows();
  const { data: notifications } = useNotifications();

  const [sourceTitle, setSourceTitle] = React.useState("");
  const [sourceType, setSourceType] =
    React.useState<KnowledgeSourceType>("Website");
  const [sourceUrl, setSourceUrl] = React.useState("");

  React.useEffect(() => {
    if (!notificationsDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotificationsDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [notificationsDrawerOpen, setNotificationsDrawerOpen]);

  const q = query.trim().toLowerCase();

  const matchedRoutes = ALL_NAV_ITEMS.filter(
    (item) =>
      !q ||
      item.label.toLowerCase().includes(q) ||
      item.section.toLowerCase().includes(q) ||
      item.href.toLowerCase().includes(q)
  ).slice(0, q ? 14 : 6);

  const matchedContacts = contacts
    .filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    )
    .slice(0, 4);

  const matchedDeals = deals
    .filter(
      (d) =>
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.company.toLowerCase().includes(q) ||
        d.stage.toLowerCase().includes(q)
    )
    .slice(0, 3);

  const matchedThreads = threads
    .filter(
      (t) =>
        !q ||
        t.contactName.toLowerCase().includes(q) ||
        t.company.toLowerCase().includes(q) ||
        t.intent.toLowerCase().includes(q)
    )
    .slice(0, 3);

  const matchedSources = sources
    .filter(
      (s) =>
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.type.toLowerCase().includes(q)
    )
    .slice(0, 3);

  const matchedWorkflows = workflows
    .filter(
      (w) =>
        !q ||
        w.name.toLowerCase().includes(q) ||
        w.triggerType.toLowerCase().includes(q)
    )
    .slice(0, 3);

  const navigateAndClose = (href: string) => {
    setSearchDialogOpen(false);
    setQuery("");
    router.push(href);
  };

  const handleAddSource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceTitle.trim() || !sourceUrl.trim()) return;

    const newSource: KnowledgeSource = {
      id: `kb-${Date.now()}`,
      title: sourceTitle.trim(),
      type: sourceType,
      urlOrPath: sourceUrl.trim(),
      chunks: 48,
      status: "Indexed",
      lastSyncedAt: "Just now",
      sizeLabel: sourceType === "Website" ? "12 pages" : "Indexed",
      syncFrequency: "Daily",
    };

    ingestMutation.mutate(newSource, {
      onSuccess: () => {
        setSourceTitle("");
        setSourceUrl("");
        setSourceType("Website");
        setAddSourceDialogOpen(false);
        router.push("/ai/knowledge-base");
      },
    });
  };

  const handleMarkAllRead = () => {
    queryClient.setQueryData<WorkspaceNotification[]>(
      ["workspace-notifications", workspaceId],
      (prev = []) => prev.map((n) => ({ ...n, read: true }))
    );
  };

  const handleOpenNotification = (notif: WorkspaceNotification) => {
    queryClient.setQueryData<WorkspaceNotification[]>(
      ["workspace-notifications", workspaceId],
      (prev = []) =>
        prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
    );
    setNotificationsDrawerOpen(false);
    router.push(notif.href);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <>
      {/* Global Command Search (Cmd+K / Ctrl+K) */}
      <Dialog open={searchDialogOpen} onOpenChange={setSearchDialogOpen}>
        <DialogContent className="max-w-xl p-0 gap-0 overflow-hidden">
          <div className="flex items-center border-b border-border px-4 py-3 pr-10">
            <Search className="mr-2.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Jump to any of 14 routes or search leads, deals, docs, workflows..."
              className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </div>

          <div className="max-h-[420px] overflow-y-auto p-3 space-y-4">
            {matchedRoutes.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground">
                  Navigation Routes
                </p>
                <div className="space-y-0.5">
                  {matchedRoutes.map((route) => {
                    const Icon = route.icon;
                    return (
                      <button
                        key={route.href}
                        type="button"
                        onClick={() => navigateAndClose(route.href)}
                        className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-4 w-4 shrink-0 text-primary dark:text-[#D18B9F]" />
                          <span className="truncate font-medium text-foreground">
                            {route.label}
                          </span>
                          <span className="text-xs text-muted-foreground truncate">
                            · {route.section}
                          </span>
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {matchedContacts.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground">
                  Contacts & Leads
                </p>
                <div className="space-y-0.5">
                  {matchedContacts.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => navigateAndClose("/crm/contacts")}
                      className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Users className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate font-medium text-foreground">
                          {c.name}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          · {c.company}
                        </span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-muted-foreground">
                        ${(c.estimatedValue / 1000).toFixed(0)}k
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchedDeals.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground">
                  Deals Pipeline
                </p>
                <div className="space-y-0.5">
                  {matchedDeals.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => navigateAndClose("/crm/deals")}
                      className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Kanban className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate font-medium text-foreground">
                          {d.title}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          · {d.stage}
                        </span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-muted-foreground">
                        ${(d.value / 1000).toFixed(0)}k
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchedThreads.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground">
                  Conversations
                </p>
                <div className="space-y-0.5">
                  {matchedThreads.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setSelectedInboxThreadId(t.id);
                        navigateAndClose("/crm/inbox");
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Inbox className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate font-medium text-foreground">
                          {t.contactName}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          · {t.intent}
                        </span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t.channel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchedSources.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground">
                  Knowledge Base
                </p>
                <div className="space-y-0.5">
                  {matchedSources.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => navigateAndClose("/ai/knowledge-base")}
                      className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate font-medium text-foreground">
                          {s.title}
                        </span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-muted-foreground">
                        {s.chunks} chunks
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchedWorkflows.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground">
                  n8n Workflows
                </p>
                <div className="space-y-0.5">
                  {matchedWorkflows.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => navigateAndClose("/automation/workflows")}
                      className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm hover:bg-muted transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Workflow className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate font-medium text-foreground">
                          {w.name}
                        </span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {w.triggerType}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchedRoutes.length === 0 &&
              matchedContacts.length === 0 &&
              matchedDeals.length === 0 &&
              matchedThreads.length === 0 &&
              matchedSources.length === 0 &&
              matchedWorkflows.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No workspace records match &ldquo;{query}&rdquo;.
                </p>
              )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Quick Add Knowledge Source Modal */}
      <Dialog
        open={addSourceDialogOpen}
        onOpenChange={setAddSourceDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Knowledge Source</DialogTitle>
            <DialogDescription>
              Queue a website, PDF document, Notion workspace, or API spec for
              local RAG indexing.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddSource} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Source Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  ["Website", "PDF Document", "Notion", "REST API"] as const
                ).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSourceType(t)}
                    className={`flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                      sourceType === t
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t === "Website" ? (
                      <Globe className="h-3.5 w-3.5" />
                    ) : (
                      <FileText className="h-3.5 w-3.5" />
                    )}
                    <span className="truncate">{t}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="kb-title"
                className="text-xs font-medium text-foreground"
              >
                Source Title
              </label>
              <Input
                id="kb-title"
                value={sourceTitle}
                onChange={(e) => setSourceTitle(e.target.value)}
                placeholder="e.g. Enterprise Onboarding Runbook"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="kb-url"
                className="text-xs font-medium text-foreground"
              >
                URL or Document Path
              </label>
              <Input
                id="kb-url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://docs.example.com/security"
                required
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddSourceDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Queue Knowledge Source</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Notifications Drawer */}
      {notificationsDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
            onClick={() => setNotificationsDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-label="Workspace notifications"
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-card text-card-foreground shadow-xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
                <h2 className="font-display text-base font-semibold text-foreground">
                  Notifications
                </h2>
                {unreadCount > 0 && (
                  <span className="rounded-md bg-primary/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary dark:text-[#E5B8C4] tabular-nums">
                    {unreadCount} unread
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {unreadCount > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleMarkAllRead}
                    className="h-7 px-2.5 text-xs"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Mark all read</span>
                  </Button>
                )}
                <button
                  type="button"
                  onClick={() => setNotificationsDrawerOpen(false)}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                  aria-label="Close notifications drawer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {notifications.map((notif) => (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => handleOpenNotification(notif)}
                  className={`w-full rounded-lg border p-3.5 text-left transition-colors cursor-pointer space-y-1.5 ${
                    notif.read
                      ? "border-border bg-background hover:bg-muted/40"
                      : "border-primary/35 bg-primary/5 hover:bg-primary/10"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-primary dark:text-[#E5B8C4]">
                      {notif.category}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {notif.timestamp}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-foreground">
                    {notif.title}
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {notif.detail}
                  </p>
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
