"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Mail, MessageSquare, Phone, X } from "lucide-react";
import type { ContactLead } from "@/types/crm";
import { Button } from "@/components/ui/button";

interface LeadDetailDrawerProps {
  lead: ContactLead | null;
  onClose: () => void;
}

export function LeadDetailDrawer({ lead, onClose }: LeadDetailDrawerProps) {
  React.useEffect(() => {
    if (!lead) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lead, onClose]);

  if (!lead) return null;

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
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-card text-card-foreground shadow-xl"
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
              <p className="text-xs text-muted-foreground">Handoff Status</p>
              <p className="mt-1 text-sm font-semibold text-primary dark:text-[#D18B9F]">
                {lead.handoffStatus}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pipeline Stage</p>
              <p className="mt-1 text-sm font-medium text-foreground">
                {lead.dealStage}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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
                Slack Handoff: {lead.slackChannel} · Channel: {lead.channel}
              </p>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-border pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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
        </div>

        <div className="flex items-center gap-2.5 border-t border-border px-6 py-4">
          <Button asChild className="flex-1" size="sm">
            <Link href="/crm/inbox" onClick={onClose}>
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Open in Inbox</span>
            </Link>
          </Button>
          <Button asChild variant="outline" className="flex-1" size="sm">
            <Link href="/crm/contacts" onClick={onClose}>
              <span>View Contact</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </aside>
    </div>
  );
}
