"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  Calendar,
  Mail,
  User,
  X,
} from "lucide-react";
import { useUpdateDealDetailsMutation } from "@/hooks/use-crm-mutations";
import type { DealItem, DealStage } from "@/types/crm";
import { Button } from "@/components/ui/button";

const PIPELINE_STAGES: DealStage[] = [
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

interface DealDetailDrawerProps {
  deal: DealItem | null;
  onClose: () => void;
}

export function DealDetailDrawer({ deal, onClose }: DealDetailDrawerProps) {
  const updateDealMutation = useUpdateDealDetailsMutation();
  const [notesDraft, setNotesDraft] = React.useState(deal?.notes ?? "");

  React.useEffect(() => {
    if (!deal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deal, onClose]);

  if (!deal) return null;

  const weighted = Math.round((deal.value * deal.probability) / 100);

  const handleStageChange = (newStage: DealStage) => {
    updateDealMutation.mutate({ dealId: deal.id, stage: newStage });
  };

  const handleSaveNotes = (e: React.FormEvent) => {
    e.preventDefault();
    updateDealMutation.mutate({
      dealId: deal.id,
      notes: notesDraft.trim(),
    });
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
        aria-label={`Deal details for ${deal.title}`}
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-card text-card-foreground shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-5">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-primary dark:text-[#D18B9F]">
              {deal.company} · {deal.niche}
            </p>
            <h2 className="font-display text-base font-semibold text-foreground leading-snug">
              {deal.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            aria-label="Close deal drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

          <div className="grid grid-cols-2 gap-4 border-b border-border pb-5">
            <div>
              <p className="text-xs text-muted-foreground">Deal Value</p>
              <p className="mt-1 font-display text-xl font-bold tabular-nums text-foreground">
                ${deal.value.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Weighted Value</p>
              <p className="mt-1 font-display text-xl font-bold tabular-nums text-primary dark:text-[#E5B8C4]">
                ${weighted.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pipeline Stage</p>
              <select
                value={deal.stage}
                onChange={(e) => handleStageChange(e.target.value as DealStage)}
                aria-label="Deal stage"
                className="mt-1 h-8 w-full rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {PIPELINE_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Win Probability</p>
              <p className="mt-2 font-mono text-sm font-semibold tabular-nums text-foreground">
                {deal.probability}%
              </p>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground">
              Stakeholder & Metadata
            </h3>
            <div className="flex items-center gap-2.5 text-foreground">
              <User className="h-3.5 w-3.5 text-muted-foreground" />
              <span>
                {deal.contactName} (Owner: {deal.owner})
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-foreground">
              <Mail className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{deal.contactEmail}</span>
            </div>
            <div className="flex items-center gap-2.5 text-foreground">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="font-mono tabular-nums">
                Target Close: {deal.closeDate}
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-foreground">
              <Bot className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
              <span>
                {deal.aiAssisted
                  ? "AI Concierge qualified & enriched"
                  : "Direct outbound opportunity"}
              </span>
            </div>
          </div>

          <form
            onSubmit={handleSaveNotes}
            className="space-y-2.5 border-t border-border pt-5"
          >
            <label
              htmlFor="deal-notes-textarea"
              className="text-xs font-semibold tracking-wide text-muted-foreground block"
            >
              Deal Notes & Next Steps
            </label>
            <textarea
              id="deal-notes-textarea"
              rows={4}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              className="w-full rounded-md border border-border bg-background p-3 text-xs leading-relaxed text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <div className="flex justify-end">
              <Button type="submit" size="sm" variant="outline">
                Save Notes
              </Button>
            </div>
          </form>
        </div>

        <div className="flex items-center gap-2.5 border-t border-border px-6 py-4">
          <Button asChild className="flex-1" size="sm">
            <Link href="/crm/inbox" onClick={onClose}>
              <span>Open Inbox</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
          <Button asChild variant="outline" className="flex-1" size="sm">
            <Link href="/crm/contacts" onClick={onClose}>
              <span>Contacts Directory</span>
            </Link>
          </Button>
        </div>
      </aside>
    </div>
  );
}
