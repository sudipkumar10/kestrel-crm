"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Moon,
  Sparkles,
  Sun,
} from "lucide-react";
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

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "New password must be at least 8 characters."),
    confirmPassword: z
      .string()
      .min(8, "Confirm password must be at least 8 characters."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export function ResetPasswordForm({
  supabaseConfigured,
}: {
  supabaseConfigured: boolean;
}) {
  const router = useRouter();
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);

  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [sessionReady, setSessionReady] = React.useState<boolean | null>(
    supabaseConfigured ? null : false
  );
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  );
  const [redirectTarget, setRedirectTarget] = React.useState<string | null>(
    null
  );

  React.useEffect(() => {
    if (!redirectTarget) return;
    const timer = setTimeout(() => {
      router.push(redirectTarget);
      router.refresh();
    }, 900);
    return () => clearTimeout(timer);
  }, [redirectTarget, router]);

  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  React.useEffect(() => {
    if (!supabaseConfigured) {
      return;
    }

    let mounted = true;
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      if (mounted) {
        setSessionReady(Boolean(data.user));
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (
        event === "PASSWORD_RECOVERY" ||
        event === "SIGNED_IN" ||
        event === "USER_UPDATED"
      ) {
        setSessionReady(Boolean(session?.user));
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabaseConfigured]);

  const handleSubmit = async (values: ResetPasswordValues) => {
    setServerError(null);
    setSuccessMessage(null);

    if (!supabaseConfigured) {
      setServerError(
        "Supabase credentials are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to update account passwords."
      );
      return;
    }

    try {
      const supabase = createClient();
      const { data: userCheck } = await supabase.auth.getUser();
      if (!userCheck.user) {
        setServerError(
          "Your recovery session is missing or expired. Please request a fresh password reset link."
        );
        return;
      }

      const { error } = await supabase.auth.updateUser({
        password: values.password,
      });

      if (error) {
        setServerError(error.message);
        return;
      }

      const { count } = await supabase
        .from("workspace_members")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userCheck.user.id)
        .eq("status", "active");

      const destination = (count ?? 0) > 0 ? "/" : "/onboarding";

      setSuccessMessage(
        "Password updated successfully. Redirecting you to your workspace..."
      );
      setRedirectTarget(destination);
    } catch (err) {
      setServerError(
        err instanceof Error
          ? err.message
          : "Unable to update password. Please try again."
      );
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
                  <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to update
                  user passwords.
                </p>
              </div>
            </div>
          </div>
        )}

        <Card>
          <CardHeader className="space-y-1.5 border-b border-border pb-4">
            <p className="text-[11px] font-medium text-primary dark:text-[#E5B8C4]">
              24/7 AI Sales & Support · Set New Password
            </p>
            <CardTitle className="font-display text-xl">
              Choose a new password
            </CardTitle>
            <CardDescription>
              Enter a strong password of at least 8 characters to secure your Kestrel CRM
              account.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-5 space-y-4">
            {supabaseConfigured && sessionReady === false && !successMessage && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-md border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1">
                  <p className="font-medium">Recovery session not detected</p>
                  <p className="opacity-90">
                    Open this page directly from your password reset email link, or{" "}
                    <Link
                      href="/forgot-password"
                      className="underline font-medium"
                    >
                      request a new link
                    </Link>
                    .
                  </p>
                </div>
              </div>
            )}

            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            {successMessage && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-md border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-3.5"
              noValidate
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="reset-password"
                  className="text-xs font-medium text-foreground"
                >
                  New Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="reset-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Minimum 8 characters"
                    className="pl-8 pr-9 text-xs"
                    {...form.register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {form.formState.errors.password?.message && (
                  <p className="text-[11px] text-destructive">
                    {form.formState.errors.password.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reset-confirm-password"
                  className="text-xs font-medium text-foreground"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="reset-confirm-password"
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Re-enter your new password"
                    className="pl-8 pr-9 text-xs"
                    {...form.register("confirmPassword")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={
                      showConfirm ? "Hide confirm password" : "Show confirm password"
                    }
                    className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showConfirm ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {form.formState.errors.confirmPassword?.message && (
                  <p className="text-[11px] text-destructive">
                    {form.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full whitespace-nowrap"
                disabled={form.formState.isSubmitting || Boolean(successMessage)}
              >
                <span>
                  {form.formState.isSubmitting
                    ? "Updating password..."
                    : "Update Password"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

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
