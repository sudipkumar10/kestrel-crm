"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Mail,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  formatAuthError,
  type FormattedAuthError,
} from "@/lib/supabase/auth-errors";
import { getSiteUrl } from "@/lib/supabase/url";
import { useResendCooldown } from "@/hooks/use-resend-cooldown";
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

const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid work email address."),
});

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordForm({
  supabaseConfigured,
}: {
  supabaseConfigured: boolean;
}) {
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);

  const [authAlert, setAuthAlert] = React.useState<FormattedAuthError | null>(
    null
  );
  const [submittedEmail, setSubmittedEmail] = React.useState<string | null>(
    null
  );
  const [resending, setResending] = React.useState(false);

  const { secondsLeft, isCoolingDown, startCooldown } = useResendCooldown(60);

  const form = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const dispatchResetEmail = async (email: string) => {
    setAuthAlert(null);

    if (!supabaseConfigured) {
      setAuthAlert({
        severity: "error",
        message:
          "Supabase credentials are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to send password reset emails.",
      });
      return;
    }

    try {
      const supabase = createClient();
      const redirectTo = `${getSiteUrl()}/auth/callback?next=${encodeURIComponent(
        "/reset-password"
      )}`;

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo,
      });

      if (error) {
        const formatted = formatAuthError(error);
        setAuthAlert(formatted);
        if (formatted.retryAfterSeconds) {
          startCooldown(formatted.retryAfterSeconds);
        }
        return;
      }

      setSubmittedEmail(email);
      startCooldown(60);
    } catch (err) {
      const formatted = formatAuthError(err);
      setAuthAlert(formatted);
      if (formatted.retryAfterSeconds) {
        startCooldown(formatted.retryAfterSeconds);
      }
    }
  };

  const handleSubmit = async (values: ForgotPasswordValues) => {
    if (isCoolingDown) return;
    await dispatchResetEmail(values.email);
  };

  const handleResend = async () => {
    if (!submittedEmail || isCoolingDown) return;
    setResending(true);
    try {
      await dispatchResetEmail(submittedEmail);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring whitespace-nowrap shrink-0"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
            K
          </span>
          <span className="font-display text-base font-bold tracking-tight text-foreground">
            Kestrel CRM
          </span>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          <Button asChild variant="outline" size="sm" className="whitespace-nowrap">
            <Link href="/login">Sign in</Link>
          </Button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "light" ? "Switch to dark mode" : "Switch to light mode"
            }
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

      {/* Centered Card */}
      <main className="mx-auto my-8 w-full max-w-md space-y-4">
        {!supabaseConfigured && (
          <div className="rounded-lg border border-primary/30 bg-primary/[0.06] p-3.5 text-xs text-foreground dark:bg-primary/15">
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-[#E5B8C4]" />
              <div className="space-y-1">
                <p className="font-semibold">Local Demo Fallback Active</p>
                <p className="text-muted-foreground leading-relaxed">
                  Configure <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                  <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to send live
                  password recovery emails.
                </p>
              </div>
            </div>
          </div>
        )}

        <Card>
          <CardHeader className="space-y-1.5 border-b border-border pb-4">
            <p className="text-[11px] font-medium text-primary dark:text-[#E5B8C4]">
              24/7 AI Sales & Support · Account Recovery
            </p>
            <CardTitle className="font-display text-xl">
              Reset your password
            </CardTitle>
            <CardDescription>
              Enter the work email tied to your Kestrel CRM workspace and we will send a
              secure recovery link.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-5 space-y-4">
            {authAlert && (
              <div
                role="alert"
                className={
                  authAlert.severity === "warning"
                    ? "flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300"
                    : "flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
                }
              >
                {authAlert.severity === "warning" ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{authAlert.message}</span>
              </div>
            )}

            {submittedEmail ? (
              <div className="space-y-3">
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-md border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs text-emerald-800 dark:text-emerald-300"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Check your email for a password reset link
                    </p>
                    <p className="leading-relaxed opacity-90">
                      We sent recovery instructions to{" "}
                      <span className="font-medium">{submittedEmail}</span>. Open the link
                      in this browser to choose a new password.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1 whitespace-nowrap"
                    disabled={isCoolingDown || resending}
                    onClick={handleResend}
                  >
                    {isCoolingDown ? (
                      <>
                        <Clock className="h-3.5 w-3.5" />
                        <span className="tabular-nums">
                          Resend in {secondsLeft}s
                        </span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>
                          {resending ? "Resending..." : "Resend reset link"}
                        </span>
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    className="flex-1 whitespace-nowrap"
                    onClick={() => {
                      setSubmittedEmail(null);
                      setAuthAlert(null);
                    }}
                  >
                    Use a different email
                  </Button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={form.handleSubmit(handleSubmit)}
                className="space-y-3.5"
                noValidate
              >
                <div className="space-y-1.5">
                  <label
                    htmlFor="forgot-email"
                    className="text-xs font-medium text-foreground"
                  >
                    Work Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@company.com"
                      className="pl-8 text-xs"
                      {...form.register("email")}
                    />
                  </div>
                  {form.formState.errors.email?.message && (
                    <p className="text-[11px] text-destructive">
                      {form.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full whitespace-nowrap"
                  disabled={form.formState.isSubmitting || isCoolingDown}
                >
                  {isCoolingDown ? (
                    <>
                      <Clock className="h-4 w-4" />
                      <span className="tabular-nums">
                        Wait {secondsLeft}s before resending
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {form.formState.isSubmitting
                          ? "Sending reset link..."
                          : "Send Reset Link"}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            )}

            <div className="pt-1 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline dark:text-[#E5B8C4]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to sign in</span>
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl items-center justify-between text-[11px] text-muted-foreground">
        <span>Kestrel CRM · Enterprise Multi-Tenant Auth</span>
        <span>SOC 2 & RBAC Protected</span>
      </footer>
    </div>
  );
}
