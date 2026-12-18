"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  CheckSquare,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  X,
} from "lucide-react";
import type {
  ContactLead,
  DealStage,
  TaskItem,
  TaskPriority,
} from "@/types/crm";
import { useConversations } from "@/hooks/use-crm-data";
import {
  useAddContactNoteMutation,
  useCreateTaskMutation,
  useUpdateContactStageMutation,
} from "@/hooks/use-crm-mutations";
import { useWorkspaceContext } from "@/components/providers/workspace-provider";
import { useUiStore } from "@/stores/ui-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const STAGES: DealStage[] = [
  "New Lead",
  "Qualified",
  "Proposal Sent",
  "Negotiation",
  "Closed Won",
];

interface ContactDetailDrawerProps {
  lead: ContactLead | null;
  onClose: () => void;
}

export function ContactDetailDrawer({
  lead,
  onClose,
}: ContactDetailDrawerProps) {
  const router = useRouter();
  const { user } = useWorkspaceContext();
  const { data: threads } = useConversations();
  const updateStageMutation = useUpdateContactStageMutation();
  const addNoteMutation = useAddContactNoteMutation();
  const createTaskMutation = useCreateTaskMutation();
  const setSelectedInboxThreadId = useUiStore(
    (s) => s.setSelectedInboxThreadId
  );

  const [noteDraft, setNoteDraft] = React.useState("");
  const [taskOpen, setTaskOpen] = React.useState(false);
  const [taskTitle, setTaskTitle] = React.useState("");
  const [taskPriority, setTaskPriority] =
    React.useState<TaskPriority>("High");
  const [taskDue, setTaskDue] = React.useState("Tomorrow, 11:00 AM");

  React.useEffect(() => {
    if (!lead) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lead, onClose]);

  if (!lead) return null;

  const matchingThread = threads.find((t) => t.contactId === lead.id);

  const handleStageChange = (newStage: DealStage) => {
    updateStageMutation.mutate({ contactId: lead.id, dealStage: newStage });
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteDraft.trim()) return;
    const newNote = {
      id: `nt-${Date.now()}`,
      author: user?.fullName ?? "Marcus Vance",
      timestamp: "Just now",
      body: noteDraft.trim(),
    };
    addNoteMutation.mutate({
      contactId: lead.id,
      nextNotes: [newNote, ...lead.notes],
    });
    setNoteDraft("");
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const newTask: TaskItem = {
      id: `tsk-${Date.now()}`,
      title: taskTitle.trim(),
      description: `Follow-up created from contact record for ${lead.name} (${lead.company}).`,
      dueDate: taskDue.trim() || "Tomorrow, 11:00 AM",
      dueBucket: "Today",
      priority: taskPriority,
      status: "Open",
      assignee: lead.owner,
      relatedCompany: lead.company,
      relatedContact: lead.name,
      type: "Follow-up",
      aiGenerated: false,
    };
    createTaskMutation.mutate(newTask);
    setTaskTitle("");
    setTaskOpen(false);
  };

  const handleOpenInbox = () => {
    if (matchingThread) {
      setSelectedInboxThreadId(matchingThread.id);
    }
    onClose();
    router.push("/crm/inbox");
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-label={`Lead details for ${lead.name}`}
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border bg-card text-card-foreground shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground">
              {lead.initials}
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-semibold text-foreground">
                {lead.name}
              </h2>
              <p className="truncate text-xs text-muted-foreground">
                {lead.title} · {lead.company}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            aria-label="Close detail drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

          <div className="grid grid-cols-2 gap-4 border-b border-border pb-5">
            <div>
              <p className="text-xs text-muted-foreground">Lead Score</p>
              <p className="mt-1 font-display text-xl font-bold tabular-nums text-foreground">
                {lead.leadScore}/100
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Estimated ARR</p>
              <p className="mt-1 font-display text-xl font-bold tabular-nums text-foreground">
                ${lead.estimatedValue.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pipeline Stage</p>
              <select
                value={lead.dealStage}
                onChange={(e) =>
                  handleStageChange(e.target.value as DealStage)
                }
                aria-label="Pipeline stage"
                className="mt-1 h-8 w-full rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Handoff Status</p>
              <p className="mt-2 text-sm font-semibold text-primary dark:text-[#D18B9F]">
                {lead.handoffStatus}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground">
              AI Qualification Summary
            </h3>
            <div className="rounded-md border border-border bg-muted/40 p-3.5 space-y-2">
              <p className="text-xs font-medium text-foreground">
                Latest Action: {lead.aiAction}
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {lead.aiSummary}
              </p>
              <p className="font-mono text-[11px] text-primary dark:text-[#D18B9F]">
                Slack: {lead.slackChannel} · Source: {lead.channel} ·{" "}
                {lead.niche}
              </p>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-border pt-5">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground">
              Contact & Ownership
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2.5 text-foreground">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                <span>{lead.email}</span>
              </div>
              <div className="flex items-center gap-2.5 text-foreground">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="font-mono tabular-nums">{lead.phone}</span>
              </div>
              <div className="flex items-center justify-between pt-1 text-muted-foreground">
                <span>Account Owner</span>
                <span className="font-medium text-foreground">{lead.owner}</span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Last Activity</span>
                <span>{lead.lastActivity}</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wide text-muted-foreground">
                Quick Task Creation
              </h3>
              <button
                type="button"
                onClick={() => setTaskOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary dark:text-[#D18B9F] hover:underline cursor-pointer"
              >
                <CheckSquare className="h-3.5 w-3.5" />
                <span>{taskOpen ? "Hide Form" : "+ Create Follow-up Task"}</span>
              </button>
            </div>

            {taskOpen && (
              <form
                onSubmit={handleCreateTask}
                className="rounded-md border border-border bg-muted/30 p-3.5 space-y-3"
              >
                <Input
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder={`Follow up with ${lead.name}...`}
                  className="h-8 text-xs"
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={taskPriority}
                    onChange={(e) =>
                      setTaskPriority(e.target.value as TaskPriority)
                    }
                    className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
                  >
                    <option value="Urgent">Urgent</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                  <Input
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    placeholder="Due date"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setTaskOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm">
                    Save Task
                  </Button>
                </div>
              </form>
            )}
          </div>

          <div className="space-y-3 border-t border-border pt-5">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground">
              Notes & Context ({lead.notes.length})
            </h3>
            <form onSubmit={handleAddNote} className="flex gap-2">
              <Input
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Add an internal deal or qualification note..."
                className="h-8 text-xs"
              />
              <Button type="submit" size="sm" variant="outline">
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </Button>
            </form>

            {lead.notes.length > 0 ? (
              <div className="space-y-2.5">
                {lead.notes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-md border border-border bg-background p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {note.author}
                      </span>
                      <span>{note.timestamp}</span>
                    </div>
                    <p className="text-xs text-foreground leading-relaxed">
                      {note.body}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No manual notes recorded yet. Add context above for the deal team.
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 border-t border-border px-6 py-4">
          <Button
            type="button"
            className="flex-1"
            size="sm"
            onClick={handleOpenInbox}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Open in Inbox</span>
          </Button>
          <Button asChild variant="outline" className="flex-1" size="sm">
            <Link href="/crm/deals" onClick={onClose}>
              <span>View Pipeline</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </aside>
    </div>
  );
}
