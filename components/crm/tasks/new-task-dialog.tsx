"use client";

import * as React from "react";
import { useCreateTaskMutation } from "@/hooks/use-crm-mutations";
import { useTeamMembers } from "@/hooks/use-crm-data";
import { useWorkspaceContext } from "@/components/providers/workspace-provider";
import { useUiStore } from "@/stores/ui-store";
import type { TaskItem, TaskPriority } from "@/types/crm";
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

export function NewTaskDialog() {
  const createTaskMutation = useCreateTaskMutation();
  const { data: teamMembers } = useTeamMembers();
  const { user } = useWorkspaceContext();
  const activeCrmModal = useUiStore((s) => s.activeCrmModal);
  const setActiveCrmModal = useUiStore((s) => s.setActiveCrmModal);

  const OWNERS = React.useMemo(() => {
    const names = Array.from(
      new Set(
        [user?.fullName, ...teamMembers.map((m) => m.name)].filter(
          (n): n is string => Boolean(n && n.trim())
        )
      )
    );
    return names.length > 0 ? names : ["Unassigned"];
  }, [teamMembers, user?.fullName]);

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [relatedCompany, setRelatedCompany] = React.useState("");
  const [relatedContact, setRelatedContact] = React.useState("");
  const [priority, setPriority] = React.useState<TaskPriority>("Medium");
  const [type, setType] = React.useState<TaskItem["type"]>("Follow-up");
  const [assignee, setAssignee] = React.useState(user?.fullName ?? "Unassigned");
  const [dueDate, setDueDate] = React.useState("Today, 5:00 PM");
  const [dueBucket, setDueBucket] =
    React.useState<TaskItem["dueBucket"]>("Today");

  const open = activeCrmModal === "new-task";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const newTask: TaskItem = {
      id: `tsk-${Date.now()}`,
      title: title.trim(),
      description:
        description.trim() || "Follow-up task logged from Tasks & Activities.",
      dueDate: dueDate.trim() || "Today, 5:00 PM",
      dueBucket,
      priority,
      status: "Open",
      assignee,
      relatedCompany: relatedCompany.trim() || "Internal Workspace",
      relatedContact: relatedContact.trim() || "Unassigned Contact",
      type,
      aiGenerated: false,
    };

    createTaskMutation.mutate(newTask);

    setTitle("");
    setDescription("");
    setRelatedCompany("");
    setRelatedContact("");
    setActiveCrmModal("none");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => setActiveCrmModal(next ? "new-task" : "none")}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Follow-up Task</DialogTitle>
          <DialogDescription>
            Schedule an action item linked to a prospect, deal, or escalation
            review.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">
              Task Title
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Follow up on security questionnaire"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">
              Description
            </label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Context or deliverable notes..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Company
              </label>
              <Input
                value={relatedCompany}
                onChange={(e) => setRelatedCompany(e.target.value)}
                placeholder="e.g. Bramwell Health"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Contact
              </label>
              <Input
                value={relatedContact}
                onChange={(e) => setRelatedContact(e.target.value)}
                placeholder="e.g. David Chen"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground"
              >
                <option value="Urgent">Urgent</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as TaskItem["type"])}
                className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground"
              >
                <option value="Follow-up">Follow-up</option>
                <option value="Escalation Review">Escalation Review</option>
                <option value="Proposal">Proposal</option>
                <option value="Onboarding">Onboarding</option>
              </select>
            </div>
            <div className="space-y-1 col-span-2 sm:col-span-1">
              <label className="text-xs font-medium text-foreground">
                Assignee
              </label>
              <select
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground"
              >
                {OWNERS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Due Label
              </label>
              <Input
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                placeholder="Today, 5:00 PM"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Schedule Bucket
              </label>
              <select
                value={dueBucket}
                onChange={(e) =>
                  setDueBucket(e.target.value as TaskItem["dueBucket"])
                }
                className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground"
              >
                <option value="Today">Due Today</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Overdue">Overdue</option>
              </select>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveCrmModal("none")}
            >
              Cancel
            </Button>
            <Button type="submit">Create Task</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
