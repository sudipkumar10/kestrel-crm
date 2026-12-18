"use client";

import * as React from "react";
import { Check, CreditCard, Sparkles } from "lucide-react";
import { useBillingSummary } from "@/hooks/use-crm-data";
import {
  useUpdateBillingPaymentMutation,
  useUpdateBillingPlanMutation,
} from "@/hooks/use-crm-mutations";
import type { BillingSummary } from "@/types/crm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface PlanTier {
  id: string;
  name: string;
  annualMonthlyUsd: number;
  monthlyUsd: number;
  badge?: string;
  description: string;
  aiQueriesLimit: number;
  knowledgeChunksLimit: number;
  slackSeatsLimit: number;
  n8nExecutionsLimit: number;
  seatsLimit: number;
  features: string[];
}

const PLAN_TIERS: PlanTier[] = [
  {
    id: "starter",
    name: "Starter Plan",
    annualMonthlyUsd: 99,
    monthlyUsd: 124,
    description: "Core 24/7 AI chat & CRM capture for growing teams.",
    aiQueriesLimit: 10000,
    knowledgeChunksLimit: 25000,
    slackSeatsLimit: 5,
    n8nExecutionsLimit: 25000,
    seatsLimit: 5,
    features: [
      "10,000 AI Queries / mo",
      "25,000 Vector DB Chunks",
      "5 Slack Connected Seats",
      "25,000 n8n Executions / mo",
    ],
  },
  {
    id: "growth",
    name: "Growth Plan",
    annualMonthlyUsd: 179,
    monthlyUsd: 219,
    description: "Multi-channel RAG deflection & Slack escalation routing.",
    aiQueriesLimit: 25000,
    knowledgeChunksLimit: 60000,
    slackSeatsLimit: 10,
    n8nExecutionsLimit: 60000,
    seatsLimit: 10,
    features: [
      "25,000 AI Queries / mo",
      "60,000 Vector DB Chunks",
      "10 Slack Connected Seats",
      "60,000 n8n Executions / mo",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise Pro Plan",
    annualMonthlyUsd: 299,
    monthlyUsd: 369,
    badge: "Recommended",
    description: "Full RBAC, BYOK LLM keys, SLA routing & high-volume webhooks.",
    aiQueriesLimit: 50000,
    knowledgeChunksLimit: 100000,
    slackSeatsLimit: 15,
    n8nExecutionsLimit: 100000,
    seatsLimit: 15,
    features: [
      "50,000 AI Queries / mo",
      "100,000 Vector DB Chunks",
      "15 Slack Connected Seats",
      "100,000 n8n Executions / mo",
    ],
  },
];

export function UpgradePlanModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: billing } = useBillingSummary();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        {open && (
          <UpgradePlanBody
            key={`${billing.planName}-${billing.billingCycle}`}
            billing={billing}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function UpgradePlanBody({
  billing,
  onClose,
}: {
  billing: BillingSummary;
  onClose: () => void;
}) {
  const updatePlanMutation = useUpdateBillingPlanMutation();
  const [cycle, setCycle] = React.useState<"Monthly" | "Annual">(
    billing.billingCycle
  );
  const [selectedPlanName, setSelectedPlanName] = React.useState(
    billing.planName
  );

  const handleApplyPlan = () => {
    const tier =
      PLAN_TIERS.find((t) => t.name === selectedPlanName) ?? PLAN_TIERS[2];
    const nextPrice =
      cycle === "Annual" ? tier.annualMonthlyUsd : tier.monthlyUsd;

    updatePlanMutation.mutate(
      {
        planName: tier.name,
        billingCycle: cycle,
        monthlyPriceUsd: nextPrice,
        aiQueriesLimit: tier.aiQueriesLimit,
        knowledgeChunksLimit: tier.knowledgeChunksLimit,
        slackSeatsLimit: tier.slackSeatsLimit,
        n8nExecutionsLimit: tier.n8nExecutionsLimit,
        seatsLimit: tier.seatsLimit,
      },
      { onSuccess: () => onClose() }
    );
  };

  return (
    <>
      <DialogHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pr-6">
          <div>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
              <span>Compare & Switch Workspace Plan</span>
            </DialogTitle>
            <DialogDescription className="mt-1">
              Scale AI query limits, vector index chunks, and Slack seats
              instantly.
            </DialogDescription>
          </div>

          <div className="inline-flex items-center rounded-md border border-border bg-muted/40 p-0.5 self-start">
            {(["Monthly", "Annual"] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={updatePlanMutation.isPending}
                onClick={() => setCycle(opt)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  cycle === opt
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {opt === "Annual" ? "Annual (Save 19%)" : "Monthly"}
              </button>
            ))}
          </div>
        </div>
      </DialogHeader>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {PLAN_TIERS.map((tier) => {
          const isSelected = selectedPlanName === tier.name;
          const isCurrent =
            billing.planName === tier.name && billing.billingCycle === cycle;
          const price =
            cycle === "Annual" ? tier.annualMonthlyUsd : tier.monthlyUsd;

          return (
            <button
              key={tier.id}
              type="button"
              disabled={updatePlanMutation.isPending}
              onClick={() => setSelectedPlanName(tier.name)}
              className={`flex flex-col justify-between rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                isSelected
                  ? "border-primary bg-primary/[0.04] ring-1 ring-primary/40 dark:bg-primary/10"
                  : "border-border bg-background hover:border-primary/40"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {tier.name}
                  </span>
                  {tier.badge && (
                    <span className="rounded border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary dark:text-[#E5B8C4]">
                      {tier.badge}
                    </span>
                  )}
                </div>

                <div>
                  <span className="font-mono text-2xl font-bold tabular-nums text-foreground">
                    ${price}
                  </span>
                  <span className="text-xs text-muted-foreground"> / mo</span>
                  <p className="mt-1 text-[11px] text-muted-foreground leading-relaxed">
                    {tier.description}
                  </p>
                </div>

                <ul className="space-y-1.5 border-t border-border pt-3">
                  {tier.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-center gap-1.5 text-xs text-foreground"
                    >
                      <Check className="h-3.5 w-3.5 shrink-0 text-primary dark:text-[#D18B9F]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 pt-2 border-t border-border flex items-center justify-between text-[11px] font-medium">
                <span
                  className={
                    isSelected
                      ? "text-primary dark:text-[#E5B8C4]"
                      : "text-muted-foreground"
                  }
                >
                  {isCurrent
                    ? "Active Plan"
                    : isSelected
                    ? "Selected"
                    : "Select Tier"}
                </span>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          disabled={updatePlanMutation.isPending}
        >
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={handleApplyPlan}
          disabled={updatePlanMutation.isPending}
        >
          {updatePlanMutation.isPending
            ? "Updating Plan..."
            : "Confirm Plan Selection"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function ManagePaymentModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: billing } = useBillingSummary();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        {open && (
          <ManagePaymentBody
            key={`${billing.paymentMethodBrand}-${billing.paymentMethodLast4}`}
            billing={billing}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ManagePaymentBody({
  billing,
  onClose,
}: {
  billing: BillingSummary;
  onClose: () => void;
}) {
  const updatePaymentMutation = useUpdateBillingPaymentMutation();
  const [brand, setBrand] = React.useState(billing.paymentMethodBrand);
  const [last4, setLast4] = React.useState(billing.paymentMethodLast4);
  const [expiry, setExpiry] = React.useState(billing.paymentMethodExpiry);
  const [billingEmail, setBillingEmail] = React.useState(billing.billingEmail);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedLast4 = last4.replace(/\D/g, "").slice(-4).padStart(4, "0");

    updatePaymentMutation.mutate(
      {
        cardBrand: brand,
        cardLast4: cleanedLast4,
        cardExpiry: expiry.trim() || billing.paymentMethodExpiry,
        billingEmail: billingEmail.trim() || billing.billingEmail,
      },
      { onSuccess: () => onClose() }
    );
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
          <span>Manage Payment Method</span>
        </DialogTitle>
        <DialogDescription>
          Update the corporate card and invoice recipient for automated renewals.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Card Network
            </label>
            <select
              value={brand}
              disabled={updatePaymentMutation.isPending}
              onChange={(e) => setBrand(e.target.value)}
              aria-label="Card network"
              className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
            >
              <option value="Visa">Visa</option>
              <option value="Mastercard">Mastercard</option>
              <option value="Amex">Amex</option>
              <option value="Corporate ACH">Corporate ACH</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Last 4 Digits
            </label>
            <Input
              required
              maxLength={4}
              disabled={updatePaymentMutation.isPending}
              value={last4}
              onChange={(e) => setLast4(e.target.value)}
              placeholder="4242"
              className="h-9 font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Expiry (MM/YY)
            </label>
            <Input
              required
              disabled={updatePaymentMutation.isPending}
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
              placeholder="09/28"
              className="h-9 font-mono text-xs"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground">
            Billing & Invoice Recipient Email
          </label>
          <Input
            required
            type="email"
            disabled={updatePaymentMutation.isPending}
            value={billingEmail}
            onChange={(e) => setBillingEmail(e.target.value)}
            placeholder="ap-invoices@northstar.io"
            className="h-9 text-xs"
          />
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={updatePaymentMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={updatePaymentMutation.isPending}
          >
            {updatePaymentMutation.isPending
              ? "Saving..."
              : "Save Payment Details"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
