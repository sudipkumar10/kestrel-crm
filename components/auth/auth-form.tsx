"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Globe,
  Lock,
  Mail,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  formatAuthError,
  type FormattedAuthError,
} from "@/lib/supabase/auth-errors";
import { getSafeNextPath, getSiteUrl } from "@/lib/supabase/url";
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

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid work email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters."),
});

const signupSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name (at least 2 characters).")
    .max(80),
  email: z.string().trim().email("Enter a valid work email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters."),
});

const magicLinkSchema = z.object({
  email: z.string().trim().email("Enter a valid work email address."),
});

type LoginValues = z.infer<typeof loginSchema>;
type SignupValues = z.infer<typeof signupSchema>;
type MagicLinkValues = z.infer<typeof magicLinkSchema>;

export function AuthForm({
  mode,
  supabaseConfigured,
}: {
  mode: "login" | "signup";
  supabaseConfigured: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);

  const safeNext = getSafeNextPath(searchParams.get("next"));
  const urlError = searchParams.get("error");

  const [authMethod, setAuthMethod] = React.useState<"password" | "magic">(
    "password"
  );
  const [authAlert, setAuthAlert] = React.useState<FormattedAuthError | null>(
    urlError === "auth_callback_failed"
      ? {
          severity: "error",
          message:
            "Authentication link expired or could not be verified. Please try again.",
        }
      : urlError === "missing_auth_code"
      ? {
          severity: "error",
          message: "Missing authentication verification code.",
        }
      : null
  );
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  );
  const [pendingConfirmationEmail, setPendingConfirmationEmail] =
    React.useState<string | null>(null);
  const [resendingSignup, setResendingSignup] = React.useState(false);
  const [oauthLoading, setOauthLoading] = React.useState(false);

  const { secondsLeft, isCoolingDown, startCooldown } = useResendCooldown(60);

  const passwordForm = useForm<SignupValues | LoginValues>({
    resolver: zodResolver(mode === "signup" ? signupSchema : loginSchema),
    defaultValues:
      mode === "signup"
        ? { fullName: "", email: "", password: "" }
        : { email: "", password: "" },
  });

  const magicForm = useForm<MagicLinkValues>({
    resolver: zodResolver(magicLinkSchema),
    defaultValues: { email: "" },
  });

  const handlePasswordSubmit = async (values: SignupValues | LoginValues) => {
    setAuthAlert(null);
    setSuccessMessage(null);

    if (!supabaseConfigured) {
      setAuthAlert({
        severity: "error",
        message:
          "Supabase credentials are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable live sign-in, or continue in Demo Mode below.",
      });
      return;
    }

    const supabase = createClient();

    if (mode === "signup") {
      const signupVals = values as SignupValues;
      const redirectTo = `${getSiteUrl()}/auth/callback`;
      const { data, error } = await supabase.auth.signUp({
        email: signupVals.email,
        password: signupVals.password,
        options: {
          data: { full_name: signupVals.fullName },
          emailRedirectTo: redirectTo,
        },
      });

      if (error) {
        const formatted = formatAuthError(error);
        setAuthAlert(formatted);
        if (formatted.retryAfterSeconds) {
          startCooldown(formatted.retryAfterSeconds);
        }
        return;
      }

      if (data.session) {
        router.push("/onboarding");
        router.refresh();
        return;
      }

      setPendingConfirmationEmail(signupVals.email);
      startCooldown(60);
      setSuccessMessage(
        `Check ${signupVals.email} for a confirmation link to finish creating your workspace.`
      );
      return;
    }

    const loginVals = values as LoginValues;
    const { error } = await supabase.auth.signInWithPassword({
      email: loginVals.email,
      password: loginVals.password,
    });

    if (error) {
      setAuthAlert(formatAuthError(error));
      return;
    }

    router.push(safeNext);
    router.refresh();
  };

  const handleResendSignupConfirmation = async () => {
    if (!pendingConfirmationEmail || isCoolingDown) return;
    setAuthAlert(null);
    setResendingSignup(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: pendingConfirmationEmail,
        options: {
          emailRedirectTo: `${getSiteUrl()}/auth/callback`,
        },
      });

      if (error) {
        const formatted = formatAuthError(error);
        setAuthAlert(formatted);
        if (formatted.retryAfterSeconds) {
          startCooldown(formatted.retryAfterSeconds);
        }
        return;
      }

      startCooldown(60);
      setSuccessMessage(
        `Confirmation email re-sent to ${pendingConfirmationEmail}. Check your inbox or spam folder.`
      );
    } catch (err) {
      const formatted = formatAuthError(err);
      setAuthAlert(formatted);
      if (formatted.retryAfterSeconds) {
        startCooldown(formatted.retryAfterSeconds);
      }
    } finally {
      setResendingSignup(false);
    }
  };

  const handleMagicLinkSubmit = async (values: MagicLinkValues) => {
    if (isCoolingDown) return;
    setAuthAlert(null);
    setSuccessMessage(null);
    setPendingConfirmationEmail(null);

    if (!supabaseConfigured) {
      setAuthAlert({
        severity: "error",
        message:
          "Supabase credentials are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to send magic links.",
      });
      return;
    }

    try {
      const supabase = createClient();
      const redirectTo = `${getSiteUrl()}/auth/callback`;

      const { error } = await supabase.auth.signInWithOtp({
        email: values.email,
        options: {
          emailRedirectTo: redirectTo,
        },
      });

      if (error) {
        const formatted = formatAuthError(error);
        setAuthAlert(formatted);
        if (formatted.retryAfterSeconds) {
          startCooldown(formatted.retryAfterSeconds);
        }
        return;
      }

      startCooldown(60);
      setSuccessMessage(
        `Magic login link sent to ${values.email}. Open the link in this browser to sign in.`
      );
    } catch (err) {
      const formatted = formatAuthError(err);
      setAuthAlert(formatted);
      if (formatted.retryAfterSeconds) {
        startCooldown(formatted.retryAfterSeconds);
      }
    }
  };

  const handleGoogleOAuth = async () => {
    setAuthAlert(null);
    setSuccessMessage(null);
    setPendingConfirmationEmail(null);

    if (!supabaseConfigured) {
      setAuthAlert({
        severity: "error",
        message:
          "Supabase credentials are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable Google SSO.",
      });
      return;
    }

    setOauthLoading(true);
    try {
      const supabase = createClient();
      const callbackUrl = `${getSiteUrl()}/auth/callback`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl,
          queryParams: { access_type: "offline", prompt: "consent" },
        },
      });

      if (error) {
        setOauthLoading(false);
        setAuthAlert(formatAuthError(error, { callbackUrl }));
      }
    } catch (err) {
      setOauthLoading(false);
      setAuthAlert(formatAuthError(err));
    }
  };

  const signupErrors = passwordForm.formState.errors as Partial<
    Record<"fullName" | "email" | "password", { message?: string }>
  >;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
            K
          </span>
          <span className="font-display text-base font-bold tracking-tight text-foreground">
            Kestrel CRM
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={mode === "login" ? "/signup" : "/login"}>
              {mode === "login" ? "Create account" : "Sign in"}
            </Link>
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

      {/* Centered Enterprise Auth Card */}
      <main className="mx-auto my-8 w-full max-w-md space-y-4">
        {!supabaseConfigured && (
          <div className="rounded-lg border border-primary/30 bg-primary/[0.06] p-3.5 text-xs text-foreground dark:bg-primary/15">
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-[#E5B8C4]" />
              <div className="space-y-1.5">
                <p className="font-semibold">
                  Local Demo Fallback Active
                </p>
                <p className="text-muted-foreground leading-relaxed">
                  Configure <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                  <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to activate
                  live Supabase authentication, or return to the interactive demo workspace.
                </p>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline dark:text-[#E5B8C4]"
                >
                  <span>Open Demo Workspace</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </div>
        )}

        <Card>
          <CardHeader className="space-y-1.5 border-b border-border pb-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary dark:text-[#E5B8C4]">
                <ShieldCheck className="h-3 w-3" />
                <span>24/7 AI Sales & Support</span>
              </span>
            </div>
            <CardTitle className="font-display text-xl pt-1">
              {mode === "login"
                ? "Sign in to your workspace"
                : "Create your Kestrel account"}
            </CardTitle>
            <CardDescription>
              {mode === "login"
                ? "Access your CRM pipeline, RAG inbox, knowledge base, and automation flows."
                : "Start with a dedicated multi-tenant workspace and Kestrel Concierge AI."}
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

            {successMessage && (
              <div
                role="status"
                className="space-y-2.5 rounded-md border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-400"
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{successMessage}</span>
                </div>
                {pendingConfirmationEmail && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full whitespace-nowrap bg-background/80 text-foreground"
                    disabled={isCoolingDown || resendingSignup}
                    onClick={handleResendSignupConfirmation}
                  >
                    {isCoolingDown ? (
                      <>
                        <Clock className="h-3.5 w-3.5" />
                        <span className="tabular-nums">
                          Resend confirmation in {secondsLeft}s
                        </span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>
                          {resendingSignup
                            ? "Resending confirmation..."
                            : "Resend confirmation email"}
                        </span>
                      </>
                    )}
                  </Button>
                )}
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={oauthLoading}
              onClick={handleGoogleOAuth}
            >
              <Globe className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
              <span>
                {oauthLoading ? "Redirecting to Google..." : "Continue with Google"}
              </span>
            </Button>

            <div className="relative flex items-center py-1">
              <div className="flex-1 border-t border-border" />
              <span className="px-3 text-[11px] font-medium text-muted-foreground">
                OR CONTINUE WITH EMAIL
              </span>
              <div className="flex-1 border-t border-border" />
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-md border border-border bg-muted/40 p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMethod("password");
                  setAuthAlert(null);
                  setSuccessMessage(null);
                  setPendingConfirmationEmail(null);
                }}
                className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  authMethod === "password"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Email & Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMethod("magic");
                  setAuthAlert(null);
                  setSuccessMessage(null);
                  setPendingConfirmationEmail(null);
                }}
                className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  authMethod === "magic"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Magic Link / OTP
              </button>
            </div>

            {authMethod === "password" ? (
              <form
                onSubmit={passwordForm.handleSubmit(handlePasswordSubmit)}
                className="space-y-3.5"
                noValidate
              >
                {mode === "signup" && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-full-name"
                      className="text-xs font-medium text-foreground"
                    >
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="auth-full-name"
                        placeholder="Marcus Vance"
                        className="pl-8 text-xs"
                        {...passwordForm.register("fullName" as const)}
                      />
                    </div>
                    {signupErrors.fullName?.message && (
                      <p className="text-[11px] text-destructive">
                        {signupErrors.fullName.message}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-email"
                    className="text-xs font-medium text-foreground"
                  >
                    Work Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@company.com"
                      className="pl-8 text-xs"
                      {...passwordForm.register("email")}
                    />
                  </div>
                  {signupErrors.email?.message && (
                    <p className="text-[11px] text-destructive">
                      {signupErrors.email.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-password"
                      className="text-xs font-medium text-foreground"
                    >
                      Password
                    </label>
                    {mode === "login" && (
                      <Link
                        href="/forgot-password"
                        className="text-xs font-medium text-primary hover:underline dark:text-[#E5B8C4]"
                      >
                        Forgot password?
                      </Link>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="auth-password"
                      type="password"
                      autoComplete={
                        mode === "signup" ? "new-password" : "current-password"
                      }
                      placeholder="Minimum 8 characters"
                      className="pl-8 text-xs"
                      {...passwordForm.register("password")}
                    />
                  </div>
                  {signupErrors.password?.message && (
                    <p className="text-[11px] text-destructive">
                      {signupErrors.password.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={passwordForm.formState.isSubmitting}
                >
                  <span>
                    {passwordForm.formState.isSubmitting
                      ? mode === "login"
                        ? "Signing in..."
                        : "Creating account..."
                      : mode === "login"
                      ? "Sign In"
                      : "Create Account"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            ) : (
              <form
                onSubmit={magicForm.handleSubmit(handleMagicLinkSubmit)}
                className="space-y-3.5"
                noValidate
              >
                <div className="space-y-1.5">
                  <label
                    htmlFor="magic-email"
                    className="text-xs font-medium text-foreground"
                  >
                    Work Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="magic-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@company.com"
                      className="pl-8 text-xs"
                      {...magicForm.register("email")}
                    />
                  </div>
                  {magicForm.formState.errors.email?.message && (
                    <p className="text-[11px] text-destructive">
                      {magicForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full whitespace-nowrap"
                  disabled={magicForm.formState.isSubmitting || isCoolingDown}
                >
                  {isCoolingDown ? (
                    <>
                      <Clock className="h-4 w-4" />
                      <span className="tabular-nums">
                        Resend available in {secondsLeft}s
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {magicForm.formState.isSubmitting
                          ? "Sending link..."
                          : "Send One-Time Sign-In Link"}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            )}

            <p className="text-center text-xs text-muted-foreground pt-1">
              {mode === "login" ? (
                <>
                  Need a new workspace?{" "}
                  <Link
                    href="/signup"
                    className="font-medium text-primary hover:underline dark:text-[#E5B8C4]"
                  >
                    Create an account
                  </Link>
                </>
              ) : (
                <>
                  Already have a workspace account?{" "}
                  <Link
                    href="/login"
                    className="font-medium text-primary hover:underline dark:text-[#E5B8C4]"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </p>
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
