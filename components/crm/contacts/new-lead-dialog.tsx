"use client";

import * as React from "react";
import { useCreateLeadMutation } from "@/hooks/use-crm-mutations";
import { useTeamMembers } from "@/hooks/use-crm-data";
import { useWorkspaceContext } from "@/components/providers/workspace-provider";
import { useUiStore } from "@/stores/ui-store";
import type {
  ChannelType,
  ContactLead,
  DealStage,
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

const STAGES: DealStage[] = [
  "New Lead",
  "Qualified",
  "Proposal Sent",
  "Negotiation",
  "Closed Won",
];

const CHANNELS: ChannelType[] = [
  "Web Chat",
  "Slack Connect",
  "Email",
  "Docs & Help",
  "WhatsApp",
];

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function NewLeadDialog() {
  const createLeadMutation = useCreateLeadMutation();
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

  const [name, setName] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [company, setCompany] = React.useState("");
  const [niche, setNiche] = React.useState("Cloud Infrastructure");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [estimatedValue, setEstimatedValue] = React.useState("0");
  const [leadScore, setLeadScore] = React.useState("50");
  const [dealStage, setDealStage] = React.useState<DealStage>("New Lead");
  const [owner, setOwner] = React.useState(user?.fullName ?? "Unassigned");
  const [channel, setChannel] = React.useState<ChannelType>("Web Chat");

  const open = activeCrmModal === "new-lead";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !company.trim() || !email.trim()) return;

    const scoreNum = Math.min(100, Math.max(1, Number(leadScore) || 75));
    const valueNum = Math.max(0, Number(estimatedValue) || 50000);

    const newLead: ContactLead = {
      id: `cnt-${Date.now()}`,
      name: name.trim(),
      initials: getInitials(name),
      title: title.trim() || "VP of Operations",
      company: company.trim(),
      niche: niche.trim() || "Enterprise SaaS",
      email: email.trim(),
      phone: phone.trim() || "+1 (415) 555-0100",
      leadScore: scoreNum,
      dealStage,
      estimatedValue: valueNum,
      owner,
      aiStatus: scoreNum >= 80 ? "AI Qualifying" : "AI Nurture",
      handoffStatus: scoreNum >= 80 ? "Qualified" : "In Progress",
      aiAction: "Captured inbound lead & enriched firmographics",
      slackChannel:
        scoreNum >= 85 ? "#enterprise-inbound" : "#support-triage",
      aiSummary: `New ${channel} prospect at ${company.trim()} (${niche}). Initial qualification score ${scoreNum}/100 assigned to ${owner}.`,
      channel,
      lastActivity: "Just now",
      createdAt: "2026-12-15",
      notes: [],
    };

    createLeadMutation.mutate(newLead);

    setName("");
    setTitle("");
    setCompany("");
    setEmail("");
    setEstimatedValue("75000");
    setLeadScore("82");
    setActiveCrmModal("none");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => setActiveCrmModal(next ? "new-lead" : "none")}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New Contact / Lead</DialogTitle>
          <DialogDescription>
            Add a prospect directly to your local CRM directory and assign an
            account owner.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Full Name
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Jordan Reyes"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Job Title
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. VP of Customer Success"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Company
              </label>
              <Input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Meridian Cloud"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Segment / Niche
              </label>
              <Input
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                placeholder="Cloud Infrastructure"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Work Email
              </label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jordan@meridian.io"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Phone
              </label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (415) 555-0192"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Est. ARR ($)
              </label>
              <Input
                type="number"
                min={0}
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Score (1–100)
              </label>
              <Input
                type="number"
                min={1}
                max={100}
                value={leadScore}
                onChange={(e) => setLeadScore(e.target.value)}
              />
            </div>
            <div className="space-y-1 col-span-2">
              <label className="text-xs font-medium text-foreground">
                Deal Stage
              </label>
              <select
                value={dealStage}
                onChange={(e) => setDealStage(e.target.value as DealStage)}
                className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Account Owner
              </label>
              <select
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {OWNERS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Source Channel
              </label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as ChannelType)}
                className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {CHANNELS.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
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
            <Button type="submit">Add Lead</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
