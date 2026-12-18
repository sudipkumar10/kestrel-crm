"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  Hash,
  LogOut,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  clearActiveWorkspaceAction,
  createInitialWorkspaceAction,
} from "@/app/actions/workspace";
import { createClient } from "@/lib/supabase/client";
import { useUiStore } from "@/stores/ui-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const onboardingSchema = z.object({
  workspaceName: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters.")
    .max(80),
  industry: z.string().trim().min(2, "Select your industry vertical."),
  aiTone: z.enum([
    "Consultative & Executive",
    "Direct & Technical",
    "Warm & Conversational",
  ]),
  slackChannel: z
    .string()
    .trim()
    .min(2, "Enter a Slack escalation channel.")
    .max(60),
});

type OnboardingValues = z.infer<typeof onboardingSchema>;

const INDUSTRIES = [
  "B2B SaaS & Enterprise Cloud",
  "Healthcare Tech & Life Sciences",
  "Financial Services & FinTech",
  "Logistics & Freight",
  "Cybersecurity",
  "Enterprise Retail & Commerce",
];

const AI_TONES: OnboardingValues["aiTone"][] = [
  "Consultative & Executive",
  "Direct & Technical",
  "Warm & Conversational",
];

export function OnboardingWizard({
  userEmail,
  userName,
  isDemoMode,
}: {
  userEmail: string;
  userName: string;
  isDemoMode: boolean;
}) {
  const router = useRouter();
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);

  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [loggingOut, setLoggingOut] = React.useState(false);

  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      workspaceName: userName ? `${userName.split(" ")[0]}'s Workspace` : "",
      industry: "B2B SaaS & Enterprise Cloud",
      aiTone: "Consultative & Executive",
      slackChannel: "#sales-leads",
    },
  });

  const onSubmit = async (values: OnboardingValues) => {
    setSubmitError(null);
    const result = await createInitialWorkspaceAction(values);

    if (!result.ok || !result.workspaceId) {
      setSubmitError(result.error ?? "Failed to initialize workspace.");
      return;
    }

    setActiveWorkspaceId(result.workspaceId);
    router.push("/");
    router.refresh();
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    setSubmitError(null);
    try {
      if (!isDemoMode) {
        const supabase = createClient();
        await supabase.auth.signOut();
      }
    } catch {
      // Proceed with local cleanup and redirect even if remote signOut fails
    }

    try {
      await clearActiveWorkspaceAction();
    } catch {
      // Non-fatal cookie cleanup
    }

    setActiveWorkspaceId("");
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between p-4 sm:p-6">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
            K
          </span>
          <span className="font-display text-base font-bold tracking-tight text-foreground">
            Kestrel CRM
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isDemoMode && (
            <Button asChild variant="outline" size="sm">
              <Link href="/">Skip to Demo</Link>
            </Button>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      <main className="mx-auto my-8 w-full max-w-2xl">
        <Card>
          <CardHeader className="border-b border-border pb-4 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary dark:text-[#E5B8C4]">
                <Sparkles className="h-3 w-3" />
                <span>Workspace Provisioning</span>
              </span>
              <div className="flex items-center gap-2.5">
                {userEmail && (
                  <span className="font-mono text-[11px] text-muted-foreground truncate max-w-[220px]">
                    {userEmail}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{loggingOut ? "Signing out..." : "Log out"}</span>
                </button>
              </div>
            </div>
            <CardTitle className="font-display text-xl pt-1">
              Set up your enterprise AI CRM workspace
            </CardTitle>
            <CardDescription>
              We will provision your multi-tenant workspace, Super Admin RBAC
              seat, default Kestrel Concierge RAG profile, and starter usage
              quotas in one step.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-5">
            {submitError && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-5"
              noValidate
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="ws-name"
                    className="text-xs font-medium text-foreground"
                  >
                    Workspace Name
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="ws-name"
                      placeholder="Northstar Revenue Ops"
                      className="pl-8 text-xs"
                      {...form.register("workspaceName")}
                    />
                  </div>
                  {form.formState.errors.workspaceName?.message && (
                    <p className="text-[11px] text-destructive">
                      {form.formState.errors.workspaceName.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="ws-industry"
                    className="text-xs font-medium text-foreground"
                  >
                    Industry / Vertical
                  </label>
                  <select
                    id="ws-industry"
                    className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                    {...form.register("industry")}
                  >
                    {INDUSTRIES.map((ind) => (
                      <option key={ind} value={ind}>
                        {ind}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="ws-tone"
                    className="text-xs font-medium text-foreground"
                  >
                    Primary AI Tone
                  </label>
                  <select
                    id="ws-tone"
                    className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
                    {...form.register("aiTone")}
                  >
                    {AI_TONES.map((tone) => (
                      <option key={tone} value={tone}>
                        {tone}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="ws-slack"
                    className="text-xs font-medium text-foreground"
                  >
                    Default Slack Alert Channel
                  </label>
                  <div className="relative">
                    <Hash className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="ws-slack"
                      placeholder="#sales-leads"
                      className="pl-8 font-mono text-xs"
                      {...form.register("slackChannel")}
                    />
                  </div>
                  {form.formState.errors.slackChannel?.message && (
                    <p className="text-[11px] text-destructive">
                      {form.formState.errors.slackChannel.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-md border border-border bg-muted/30 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
                  <span>Provisioned Automatically on Launch</span>
                </p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-xs text-muted-foreground">
                  {[
                    "Isolated multi-tenant workspace",
                    "Super Admin seat & full RBAC access",
                    "Kestrel Concierge RAG agent defaults",
                    "Starter subscription quota (10k queries)",
                  ].map((item) => (
                    <div key={item} className="flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 shrink-0 text-primary dark:text-[#D18B9F]" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  disabled={form.formState.isSubmitting}
                >
                  <span>
                    {form.formState.isSubmitting
                      ? "Provisioning Workspace..."
                      : "Launch Workspace"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl items-center justify-between text-[11px] text-muted-foreground">
        <span>Kestrel CRM · Idempotent Tenant Provisioning</span>
        <span>RLS & pgvector Isolation Enabled</span>
      </footer>
    </div>
  );
}
