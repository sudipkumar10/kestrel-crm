export interface FormattedAuthError {
  message: string;
  severity: "error" | "warning";
  code?: string;
  retryAfterSeconds?: number;
}

interface AuthErrorLike {
  message?: string;
  code?: string;
  status?: number;
}

function extractErrorInfo(err: unknown): {
  message: string;
  code?: string;
  status?: number;
} {
  if (typeof err === "string") {
    return { message: err };
  }
  if (err && typeof err === "object") {
    const obj = err as AuthErrorLike;
    return {
      message:
        typeof obj.message === "string" && obj.message.trim().length > 0
          ? obj.message.trim()
          : "Authentication request failed. Please try again.",
      code: typeof obj.code === "string" ? obj.code : undefined,
      status: typeof obj.status === "number" ? obj.status : undefined,
    };
  }
  return { message: "Authentication request failed. Please try again." };
}

function parseRetrySeconds(message: string): number {
  const match = message.match(/after\s+(\d+)\s+seconds?/i);
  if (match?.[1]) {
    const parsed = Number.parseInt(match[1], 10);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 300) {
      return parsed;
    }
  }
  return 60;
}

export function formatAuthError(
  err: unknown,
  options?: { callbackUrl?: string }
): FormattedAuthError {
  const { message, code, status } = extractErrorInfo(err);
  const lower = message.toLowerCase();
  const codeLower = (code ?? "").toLowerCase();

  // 1. Supabase / Brevo email send rate limits
  if (
    codeLower === "over_email_send_rate_limit" ||
    codeLower === "over_request_rate_limit" ||
    status === 429 ||
    /rate limit|too many requests|only request this after \d+ seconds/i.test(
      lower
    )
  ) {
    const retryAfterSeconds = parseRetrySeconds(message);
    return {
      severity: "warning",
      code: code ?? "over_email_send_rate_limit",
      retryAfterSeconds,
      message: `Email delivery is temporarily rate-limited. Wait ${retryAfterSeconds} seconds before resending, or sign in right away using Email & Password or Google.`,
    };
  }

  // 2. SMTP / Brevo mail delivery issues
  if (
    /smtp|error sending .*mail|error sending .*email|mail server|econnrefused|535|550|421|brevo|sendinblue/i.test(
      lower
    ) ||
    (codeLower === "unexpected_failure" && /email|mail/i.test(lower))
  ) {
    return {
      severity: "warning",
      code: code ?? "smtp_delivery_error",
      retryAfterSeconds: 60,
      message:
        "We could not dispatch the verification email due to an SMTP delivery issue. Wait a few seconds before resending (or verify Brevo Custom SMTP in Supabase), or sign in with Password or Google.",
    };
  }

  // 3. Google OAuth provider not enabled yet
  if (
    lower.includes("not enabled") ||
    lower.includes("unsupported provider")
  ) {
    const cbNote = options?.callbackUrl
      ? ` and add ${options.callbackUrl} to your Redirect URLs`
      : "";
    return {
      severity: "error",
      code,
      message: `Google OAuth is not enabled yet in your Supabase project. Enable Google under Authentication → Providers${cbNote}.`,
    };
  }

  // 4. Common credential / confirmation errors
  if (lower.includes("invalid login credentials")) {
    return {
      severity: "error",
      code,
      message:
        "Incorrect email or password. Double-check your credentials or reset your password.",
    };
  }

  if (lower.includes("email not confirmed")) {
    return {
      severity: "warning",
      code,
      message:
        "Your email address is not confirmed yet. Check your inbox for the verification link or sign in with Google.",
    };
  }

  return {
    severity: "error",
    code,
    message,
  };
}
