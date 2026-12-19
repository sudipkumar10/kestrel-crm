"use client";

import * as React from "react";
import { useCreateDealMutation } from "@/hooks/use-crm-mutations";
import { useTeamMembers } from "@/hooks/use-crm-data";
import { useWorkspaceContext } from "@/components/providers/workspace-provider";
import { useUiStore } from "@/stores/ui-store";
import type { DealItem, DealStage } from "@/types/crm";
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

const STAGE_PROBABILITY: Record<DealStage, number> = {
  "New Lead": 20,
  Qualified: 45,
  "Proposal Sent": 65,
  Negotiation: 85,
  "Closed Won": 100,
};

export function NewDealDialog() {
  const createDealMutation = useCreateDealMutation();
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
  const [company, setCompany] = React.useState("");
  const [niche, setNiche] = React.useState("Enterprise SaaS");
  const [contactName, setContactName] = React.useState("");
  const [contactEmail, setContactEmail] = React.useState("");
  const [value, setValue] = React.useState("0");
  const [stage, setStage] = React.useState<DealStage>("New Lead");
  const [owner, setOwner] = React.useState(user?.fullName ?? "Unassigned");
  const [closeDate, setCloseDate] = React.useState("");
  const [aiAssisted, setAiAssisted] = React.useState(true);

  const open = activeCrmModal === "new-deal";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !company.trim()) return;

    const numericVal = Math.max(1000, Number(value) || 50000);
    const newDeal: DealItem = {
      id: `deal-${Date.now()}`,
      title: title.trim(),
      company: company.trim(),
      niche: niche.trim() || "Enterprise SaaS",
      contactName: contactName.trim() || "Primary Stakeholder",
      contactEmail:
        contactEmail.trim() ||
        `contact@${company.trim().toLowerCase().replace(/\s+/g, "")}.com`,
      stage,
      value: numericVal,
      probability: STAGE_PROBABILITY[stage],
      owner,
      closeDate,
      aiAssisted,
      lastTouch: "Just now",
      notes: "Created in Deals Pipeline workspace.",
    };

    createDealMutation.mutate(newDeal);

    setTitle("");
    setCompany("");
    setContactName("");
    setContactEmail("");
    setValue("85000");
    setActiveCrmModal("none");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => setActiveCrmModal(next ? "new-deal" : "none")}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Pipeline Deal</DialogTitle>
          <DialogDescription>
            Create a revenue opportunity across your local pipeline stages.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">
              Deal Title
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Global Support Automation Suite"
              required
            />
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
                Pipeline / Niche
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
                Contact Name
              </label>
              <Input
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Jordan Reyes"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Contact Email
              </label>
              <Input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="jordan@meridian.io"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Value ($)
              </label>
              <Input
                type="number"
                min={0}
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Stage
              </label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as DealStage)}
                className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground"
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1 col-span-2 sm:col-span-1">
              <label className="text-xs font-medium text-foreground">
                Target Close
              </label>
              <Input
                type="date"
                value={closeDate}
                onChange={(e) => setCloseDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-1">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Deal Owner
              </label>
              <select
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm text-foreground"
              >
                {OWNERS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 pt-5 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={aiAssisted}
                onChange={(e) => setAiAssisted(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-[#713B4B]"
              />
              <span>AI Concierge Assisted</span>
            </label>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveCrmModal("none")}
            >
              Cancel
            </Button>
            <Button type="submit">Create Deal</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
