"use client";

import * as React from "react";
import Link from "next/link";
import Markdown from "react-markdown";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowUpRight,
  Bold,
  BookOpen,
  Bot,
  CheckCircle2,
  Hash,
  List,
  Paperclip,
  PauseCircle,
  PlayCircle,
  Search,
  Send,
  User,
  Workflow,
} from "lucide-react";
import {
  useAiPersona,
  useConversations,
  useContacts,
} from "@/hooks/use-crm-data";
import {
  useActiveWorkspaceKey,
  useEscalateThreadMutation,
  useMarkThreadReadMutation,
  useSendInboxMessageMutation,
  useToggleAiPauseMutation,
} from "@/hooks/use-crm-mutations";
import { useInboxRealtime } from "@/hooks/use-inbox-realtime";
import { useWorkspaceContext } from "@/components/providers/workspace-provider";
import { useUiStore } from "@/stores/ui-store";
import { QueryErrorBanner, Skeleton } from "@/components/ui/skeleton";
import type {
  ActivityFeedItem,
  ConversationMessage,
  InboxBucket,
} from "@/types/crm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type BucketTab = "All Threads" | InboxBucket;

const BUCKET_TABS: BucketTab[] = [
  "All Threads",
  "AI Handled",
  "Pending Hand-off",
  "Escalated to Slack",
];

const SAMPLE_ATTACHMENTS = [
  "Security_Compliance_Whitepaper_2026.pdf",
  "Enterprise_Order_Form_Draft.pdf",
  "SOC2_Bridge_Letter_Countersigned.pdf",
];

export function InboxView() {
  const queryClient = useQueryClient();
  const { workspaceId, isDemoMode } = useActiveWorkspaceKey();
  const { user } = useWorkspaceContext();
  const currentActorName = user?.fullName ?? "Team Member";
  useInboxRealtime(workspaceId, isDemoMode);

  const {
    data: threads,
    isLoading,
    isError,
    error,
    refetch,
  } = useConversations();
  const { data: persona } = useAiPersona();
  const { data: contacts } = useContacts();

  const sendMessageMutation = useSendInboxMessageMutation();
  const toggleAiPauseMutation = useToggleAiPauseMutation();
  const escalateThreadMutation = useEscalateThreadMutation();
  const markThreadReadMutation = useMarkThreadReadMutation();

  const selectedThreadId = useUiStore((s) => s.selectedInboxThreadId);
  const setSelectedThreadId = useUiStore((s) => s.setSelectedInboxThreadId);

  const [bucketTab, setBucketTab] = React.useState<BucketTab>("All Threads");
  const [assigneeFilter, setAssigneeFilter] = React.useState("All");
  const [statusToggle, setStatusToggle] = React.useState<
    "All" | "Unread" | "AI Active" | "Needs Escalation" | "Human Assigned"
  >("All");
  const [threadSearch, setThreadSearch] = React.useState("");
  const [threadSort, setThreadSort] = React.useState<
    "recent" | "score" | "confidence"
  >("recent");

  const [composerText, setComposerText] = React.useState("");
  const [selectedAttachment, setSelectedAttachment] = React.useState<
    string | null
  >(null);
  const [attachmentMenuOpen, setAttachmentMenuOpen] = React.useState(false);

  const assignees = React.useMemo(
    () => ["All", ...Array.from(new Set(threads.map((t) => t.assignedTo)))],
    [threads]
  );

  const filteredThreads = React.useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    const list = threads.filter((t) => {
      if (bucketTab !== "All Threads" && t.inboxBucket !== bucketTab)
        return false;
      if (assigneeFilter !== "All" && t.assignedTo !== assigneeFilter)
        return false;
      if (statusToggle === "Unread" && !t.unread) return false;
      if (
        statusToggle !== "All" &&
        statusToggle !== "Unread" &&
        t.status !== statusToggle
      )
        return false;
      if (q) {
        const lastBody = t.messages[t.messages.length - 1]?.body ?? "";
        const hay = `${t.contactName} ${t.company} ${t.intent} ${lastBody}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (threadSort === "score") {
      return [...list].sort((a, b) => b.leadScore - a.leadScore);
    }
    if (threadSort === "confidence") {
      return [...list].sort((a, b) => a.confidence - b.confidence);
    }
    return list;
  }, [threads, bucketTab, assigneeFilter, statusToggle, threadSearch, threadSort]);

  const activeThread =
    filteredThreads.find((t) => t.id === selectedThreadId) ??
    threads.find((t) => t.id === selectedThreadId) ??
    filteredThreads[0] ??
    threads[0];

  const activeContact = React.useMemo(
    () => contacts.find((c) => c.id === activeThread?.contactId) ?? null,
    [contacts, activeThread?.contactId]
  );

  const handleSelectThread = (id: string) => {
    setSelectedThreadId(id);
    const target = threads.find((t) => t.id === id);
    if (target?.unread) {
      markThreadReadMutation.mutate(id);
    }
  };

  const handleToggleAiPause = () => {
    if (!activeThread) return;
    const nextPaused = !activeThread.aiPaused;

    const systemMsg: ConversationMessage = {
      id: `m-${Date.now()}`,
      sender: "human",
      senderName: currentActorName,
      timestamp: "Just now",
      body: nextPaused
        ? `Human takeover activated by **${currentActorName}**. Automated AI replies are paused for this thread.`
        : `AI Agent **${persona.name}** resumed automated handling for this thread.`,
      eventBanner: {
        type: nextPaused ? "ai_paused" : "ai_resumed",
        title: nextPaused
          ? "AI Agent Paused · Human Takeover Active"
          : "AI Agent Resumed",
        detail: nextPaused
          ? "Replies will only be sent manually until AI is resumed."
          : "Concierge will continue RAG responses & qualification.",
      },
    };

    toggleAiPauseMutation.mutate({
      conversationId: activeThread.id,
      nextPaused,
      systemMessage: systemMsg,
    });
  };

  const handleEscalateToSlack = () => {
    if (!activeThread) return;
    const escMsg: ConversationMessage = {
      id: `m-${Date.now()}`,
      sender: "human",
      senderName: currentActorName,
      timestamp: "Just now",
      body: `Escalated conversation summary and full transcript to **${activeThread.slackChannel}** for immediate deal team review.`,
      eventBanner: {
        type: "escalated_slack",
        title: `Escalated to ${activeThread.slackChannel}`,
        detail: `Workflow: ${activeThread.workflowName} · Lead Score ${activeThread.leadScore}/100`,
      },
    };

    escalateThreadMutation.mutate({
      conversationId: activeThread.id,
      slackChannel: activeThread.slackChannel,
      systemMessage: escMsg,
    });

    const act: ActivityFeedItem = {
      id: `act-${Date.now()}`,
      actor: currentActorName,
      actorType: "human",
      action: `escalated inbox thread to ${activeThread.slackChannel}`,
      target: `${activeThread.contactName} · ${activeThread.company}`,
      timestamp: "Just now",
      detail: activeThread.intent,
    };
    queryClient.setQueryData<ActivityFeedItem[]>(
      ["activity-timeline", workspaceId],
      (prev = []) => [act, ...prev]
    );
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread) return;
    if (!composerText.trim() && !selectedAttachment) return;

    const newMessage: ConversationMessage = {
      id: `m-${Date.now()}`,
      sender: "human",
      senderName: currentActorName,
      timestamp: "Just now",
      body:
        composerText.trim() ||
        `Shared attachment: **${selectedAttachment}**`,
      attachmentLabel: selectedAttachment ?? undefined,
    };

    sendMessageMutation.mutate({
      conversationId: activeThread.id,
      message: newMessage,
    });

    setComposerText("");
    setSelectedAttachment(null);
    setAttachmentMenuOpen(false);
  };

  const insertFormat = (snippet: string) => {
    setComposerText((prev) =>
      prev ? `${prev}${prev.endsWith(" ") || prev.endsWith("\n") ? "" : " "}${snippet}` : snippet
    );
  };

  const bucketCounts = React.useMemo(() => {
    return {
      "All Threads": threads.length,
      "AI Handled": threads.filter((t) => t.inboxBucket === "AI Handled")
        .length,
      "Pending Hand-off": threads.filter(
        (t) => t.inboxBucket === "Pending Hand-off"
      ).length,
      "Escalated to Slack": threads.filter(
        (t) => t.inboxBucket === "Escalated to Slack"
      ).length,
    };
  }, [threads]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium text-primary dark:text-[#D18B9F]">
            CRM · Omnichannel Handoff
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Conversations Inbox
          </h1>
          <p className="text-sm text-muted-foreground">
            Monitor live AI qualification threads, inspect RAG citations, and
            take over or escalate conversations to Slack.
          </p>
        </div>

        <Button asChild variant="outline" size="sm">
          <Link href="/ai/playground">
            <span>Test AI Playground</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      {/* Filter Strip Above Workspace */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1">
            {BUCKET_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setBucketTab(tab)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  bucketTab === tab
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{tab}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    bucketTab === tab
                      ? "text-primary-foreground/85"
                      : "text-muted-foreground"
                  }`}
                >
                  {bucketCounts[tab]}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              aria-label="Filter inbox by assignee"
              className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {assignees.map((a) => (
                <option key={a} value={a}>
                  {a === "All" ? "All Assignees" : a}
                </option>
              ))}
            </select>

            <select
              value={statusToggle}
              onChange={(e) =>
                setStatusToggle(
                  e.target.value as
                    | "All"
                    | "Unread"
                    | "AI Active"
                    | "Needs Escalation"
                    | "Human Assigned"
                )
              }
              aria-label="Filter inbox by status"
              className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="All">Status: All</option>
              <option value="Unread">Unread Only</option>
              <option value="AI Active">AI Active</option>
              <option value="Needs Escalation">Needs Escalation</option>
              <option value="Human Assigned">Human Assigned</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {isError && (
        <QueryErrorBanner
          title="Unable to load live inbox threads"
          error={error}
          onRetry={() => void refetch()}
        />
      )}

      {/* Three-Pane SaaS Inbox Layout */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 items-start">
          <Card className="xl:col-span-3 p-4 space-y-3">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </Card>
          <Card className="xl:col-span-6 p-5 space-y-4">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-24 w-4/5" />
            <Skeleton className="h-24 w-4/5 ml-auto" />
            <Skeleton className="h-20 w-full" />
          </Card>
          <Card className="xl:col-span-3 p-4 space-y-3">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </Card>
        </div>
      ) : (
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 items-start">
        {/* LEFT PANE: Thread List */}
        <Card className="xl:col-span-3 overflow-hidden">
          <div className="border-b border-border p-3 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={threadSearch}
                onChange={(e) => setThreadSearch(e.target.value)}
                placeholder="Search threads..."
                className="h-8 pl-8 text-xs"
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span className="tabular-nums">
                {filteredThreads.length} threads
              </span>
              <select
                value={threadSort}
                onChange={(e) =>
                  setThreadSort(
                    e.target.value as "recent" | "score" | "confidence"
                  )
                }
                aria-label="Sort threads"
                className="h-7 rounded border border-border bg-background px-2 text-[11px] text-foreground"
              >
                <option value="recent">Sort: Recent</option>
                <option value="score">Sort: Lead Score</option>
                <option value="confidence">Sort: Lowest Confidence</option>
              </select>
            </div>
          </div>

          <div className="max-h-[620px] overflow-y-auto divide-y divide-border">
            {filteredThreads.length > 0 ? (
              filteredThreads.map((thread) => {
                const isSelected = activeThread?.id === thread.id;
                const snippet =
                  thread.messages[thread.messages.length - 1]?.body.replace(
                    /[*_#`>-]/g,
                    ""
                  ) ?? thread.intent;
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => handleSelectThread(thread.id)}
                    className={`w-full text-left px-3.5 py-3.5 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-primary/8 dark:bg-primary/20"
                        : "hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {thread.contactName}
                        </span>
                        {thread.unread && (
                          <span className="rounded bg-primary px-1.5 py-0.2 text-[10px] font-medium text-primary-foreground">
                            New
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                        {thread.updatedAt}
                      </span>
                    </div>

                    <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">{thread.company}</span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-foreground">
                        {thread.leadScore}
                      </span>
                    </div>

                    <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground leading-snug">
                      {snippet}
                    </p>

                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                      <span className="rounded border border-border bg-background px-1.5 py-0.5 text-muted-foreground">
                        {thread.channel}
                      </span>
                      <span
                        className={`font-medium ${
                          thread.status === "Needs Escalation"
                            ? "text-amber-700 dark:text-amber-400"
                            : thread.status === "AI Active"
                            ? "text-primary dark:text-[#D18B9F]"
                            : "text-emerald-700 dark:text-emerald-400"
                        }`}
                      >
                        {thread.status}
                      </span>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs font-medium text-foreground">
                  {threads.length === 0
                    ? "No conversations yet"
                    : "No threads match your filter selection."}
                </p>
                {threads.length === 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    Connect a channel or run a test in the AI Playground to see live threads appear here.
                  </p>
                )}
              </div>
            )}
          </div>
        </Card>

        {/* CENTER PANE: Transcript & Composer */}
        {activeThread ? (
          <Card className="xl:col-span-6 flex flex-col">
            <CardHeader className="border-b border-border py-4 px-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CardTitle className="text-base truncate">
                      {activeThread.contactName} · {activeThread.company}
                    </CardTitle>
                    <span className="rounded border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-foreground">
                      {activeThread.channel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground truncate">
                    {activeThread.intent} · Confidence{" "}
                    <span className="font-mono tabular-nums text-foreground">
                      {Math.round(activeThread.confidence * 100)}%
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={escalateThreadMutation.isPending}
                    onClick={handleEscalateToSlack}
                  >
                    <Hash className="h-3.5 w-3.5" />
                    <span>
                      {escalateThreadMutation.isPending
                        ? "Escalating..."
                        : "Escalate to Slack"}
                    </span>
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-5 space-y-5 flex-1 max-h-[500px] overflow-y-auto">
              {activeThread.messages.map((msg) => (
                <div key={msg.id} className="space-y-2.5">
                  {msg.eventBanner && (
                    <div
                      className={`rounded-md border px-3.5 py-2.5 text-xs ${
                        msg.eventBanner.type === "escalated_slack"
                          ? "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                          : msg.eventBanner.type === "lead_captured"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                          : "border-primary/30 bg-primary/8 text-foreground dark:bg-primary/15"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-semibold">
                        {msg.eventBanner.type === "escalated_slack" ? (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{msg.eventBanner.title}</span>
                      </div>
                      <p className="mt-0.5 opacity-90">
                        {msg.eventBanner.detail}
                      </p>
                    </div>
                  )}

                  <div
                    className={`flex flex-col gap-1.5 ${
                      msg.sender === "user" ? "items-start" : "items-end"
                    }`}
                  >
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      {msg.sender === "ai" ? (
                        <Bot className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
                      ) : (
                        <User className="h-3.5 w-3.5" />
                      )}
                      <span className="font-medium text-foreground">
                        {msg.senderName}
                      </span>
                      <span>
                        ({msg.sender === "user"
                          ? "Lead"
                          : msg.sender === "ai"
                          ? "AI Agent"
                          : "Human Agent"}
                        )
                      </span>
                      <span>·</span>
                      <span>{msg.timestamp}</span>
                      {msg.confidence !== undefined && (
                        <>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            {Math.round(msg.confidence * 100)}% conf
                          </span>
                        </>
                      )}
                    </div>

                    <div
                      className={`max-w-[88%] rounded-lg border px-4 py-3 text-sm leading-relaxed ${
                        msg.sender === "user"
                          ? "border-border bg-muted/50 text-foreground"
                          : msg.sender === "ai"
                          ? "border-primary/25 bg-primary/6 text-foreground dark:bg-primary/15"
                          : "border-border bg-card text-foreground"
                      }`}
                    >
                      <div className="space-y-1.5 text-sm leading-relaxed text-foreground [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-semibold [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs">
                        <Markdown>{msg.body}</Markdown>
                      </div>

                      {msg.attachmentLabel && (
                        <div className="mt-2 inline-flex items-center gap-1.5 rounded border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground">
                          <Paperclip className="h-3 w-3 text-primary dark:text-[#D18B9F]" />
                          <span>{msg.attachmentLabel}</span>
                        </div>
                      )}
                    </div>

                    {msg.citations && msg.citations.length > 0 && (
                      <div className="max-w-[88%] flex flex-wrap justify-end gap-1.5 pt-0.5">
                        {msg.citations.map((cit) => (
                          <div
                            key={cit.sourceId}
                            title={cit.excerpt}
                            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 text-[11px] text-muted-foreground"
                          >
                            <BookOpen className="h-3 w-3 shrink-0 text-primary dark:text-[#D18B9F]" />
                            <span className="font-medium text-foreground truncate max-w-[200px]">
                              {cit.title}
                            </span>
                            <span className="font-mono tabular-nums">
                              {Math.round(cit.relevance * 100)}%
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>

            {/* Composer Bar */}
            <form
              onSubmit={handleSendMessage}
              className="border-t border-border p-4 space-y-2.5 bg-muted/20"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => insertFormat("**important**")}
                    className="inline-flex h-7 items-center gap-1 rounded border border-border bg-background px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                    title="Insert bold markdown"
                  >
                    <Bold className="h-3 w-3" />
                    <span>Bold</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormat("\n- Next step: ")}
                    className="inline-flex h-7 items-center gap-1 rounded border border-border bg-background px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                    title="Insert list item"
                  >
                    <List className="h-3 w-3" />
                    <span>List</span>
                  </button>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setAttachmentMenuOpen((v) => !v)}
                      className="inline-flex h-7 items-center gap-1 rounded border border-border bg-background px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <Paperclip className="h-3 w-3" />
                      <span>Attach</span>
                    </button>
                    {attachmentMenuOpen && (
                      <div className="absolute bottom-8 left-0 z-20 w-64 rounded-md border border-border bg-popover p-1 shadow-md">
                        {SAMPLE_ATTACHMENTS.map((file) => (
                          <button
                            key={file}
                            type="button"
                            onClick={() => {
                              setSelectedAttachment(file);
                              setAttachmentMenuOpen(false);
                            }}
                            className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs text-foreground hover:bg-muted cursor-pointer"
                          >
                            <Paperclip className="h-3 w-3 shrink-0 text-primary dark:text-[#D18B9F]" />
                            <span className="truncate">{file}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {selectedAttachment && (
                  <button
                    type="button"
                    onClick={() => setSelectedAttachment(null)}
                    className="inline-flex items-center gap-1 rounded border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary dark:text-[#E5B8C4] cursor-pointer"
                  >
                    <Paperclip className="h-3 w-3" />
                    <span className="truncate max-w-[180px]">
                      {selectedAttachment}
                    </span>
                    <span>×</span>
                  </button>
                )}
              </div>

              <div className="flex items-end gap-2">
                <textarea
                  rows={2}
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  placeholder={`Reply to ${activeThread.contactName} as ${activeThread.assignedTo}...`}
                  className="flex-1 resize-none rounded-md border border-border bg-background px-3 py-2 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <Button
                  type="submit"
                  size="sm"
                  className="shrink-0"
                  disabled={sendMessageMutation.isPending}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>
                    {sendMessageMutation.isPending ? "Sending..." : "Send Message"}
                  </span>
                </Button>
              </div>
            </form>
          </Card>
        ) : null}

        {/* RIGHT PANE: Lead Context, AI Persona & Automation */}
        {activeThread && (
          <div className="xl:col-span-3 space-y-4">
            {/* Lead Context Card */}
            <Card>
              <CardHeader className="border-b border-border py-3.5 px-4">
                <CardTitle className="text-sm">Lead Context</CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-foreground">
                      {activeThread.contactName}
                    </p>
                    <p className="text-muted-foreground">
                      {activeThread.contactTitle}
                    </p>
                  </div>
                  <span className="rounded-md border border-primary/25 bg-primary/10 px-2 py-1 font-mono text-xs font-bold tabular-nums text-primary dark:text-[#E5B8C4]">
                    {activeThread.leadScore}/100
                  </span>
                </div>

                <div className="space-y-1.5 border-t border-border pt-3">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Email</span>
                    <span className="truncate font-medium text-foreground">
                      {activeThread.contactEmail}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">CRM Sync</span>
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      {activeThread.crmSynced ? "Synced" : "Pending"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Pipeline Stage</span>
                    <span className="font-medium text-foreground">
                      {activeThread.pipelineStage}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Est. ARR</span>
                    <span className="font-mono font-semibold tabular-nums text-foreground">
                      ${activeThread.estimatedValue.toLocaleString()}
                    </span>
                  </div>
                  {activeContact && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Owner</span>
                      <span className="font-medium text-foreground">
                        {activeContact.owner}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-1 flex gap-2">
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs"
                  >
                    <Link href="/crm/contacts">Contacts</Link>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs"
                  >
                    <Link href="/crm/deals">Deals</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* AI Agent Persona + Takeover Control */}
            <Card>
              <CardHeader className="border-b border-border py-3.5 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Bot className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
                  <span>AI Agent Persona</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-3 text-xs">
                <div>
                  <p className="font-semibold text-foreground">{persona.name}</p>
                  <p className="text-muted-foreground">{persona.roleTitle}</p>
                </div>
                <div className="space-y-1 text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Tone</span>
                    <span className="text-foreground">{persona.tone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Model</span>
                    <span className="font-mono text-foreground">
                      {persona.model}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Agent State</span>
                    <span
                      className={`font-medium ${
                        activeThread.aiPaused
                          ? "text-amber-700 dark:text-amber-400"
                          : "text-emerald-700 dark:text-emerald-400"
                      }`}
                    >
                      {activeThread.aiPaused ? "Paused (Human)" : "Active"}
                    </span>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant={activeThread.aiPaused ? "default" : "outline"}
                  disabled={toggleAiPauseMutation.isPending}
                  onClick={handleToggleAiPause}
                  className="w-full"
                >
                  {activeThread.aiPaused ? (
                    <>
                      <PlayCircle className="h-3.5 w-3.5" />
                      <span>Resume AI Agent</span>
                    </>
                  ) : (
                    <>
                      <PauseCircle className="h-3.5 w-3.5" />
                      <span>Pause AI Agent / Take Over</span>
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Automation & Integrations Context */}
            <Card>
              <CardHeader className="border-b border-border py-3.5 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Workflow className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
                  <span>Automation & Slack</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-2.5 text-xs">
                <div>
                  <p className="text-muted-foreground">Slack Routing Channel</p>
                  <p className="mt-0.5 font-mono font-semibold text-primary dark:text-[#E5B8C4]">
                    {activeThread.slackChannel}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Linked Workflow</p>
                  <p className="mt-0.5 font-medium text-foreground">
                    {activeThread.workflowName}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Escalation Trigger</p>
                  <p className="mt-0.5 text-foreground">
                    {activeThread.escalationTrigger}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
