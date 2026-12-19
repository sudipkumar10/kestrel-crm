import { getSiteUrl } from "@/lib/supabase/url";

if (typeof window !== "undefined") {
  throw new Error(
    "lib/email/resend.ts is strictly server-only and must never be imported in client components."
  );
}

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const DEFAULT_FROM_NAME = "Kestrel CRM";
const PLACEHOLDER_KEYS = new Set([
  "",
  "MY_BREVO_API_KEY",
  "YOUR_BREVO_API_KEY",
]);
const PLACEHOLDER_FROM = new Set([
  "",
  "noreply@yourdomain.com",
  "Kestrel CRM <noreply@yourdomain.com>",
  "MY_BREVO_FROM_EMAIL",
  "YOUR_BREVO_FROM_EMAIL",
]);

export interface ResendConfig {
  apiKey: string;
  fromEmail: string;
  fromName: string;
}

export interface SendTransactionalEmailInput {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}

export type SendTransactionalEmailResult =
  | {
      ok: true;
      skipped: false;
      id: string;
    }
  | {
      ok: false;
      skipped: boolean;
      error: string;
    };

function getBrevoConfig(): ResendConfig | null {
  const apiKey = process.env.BREVO_API_KEY?.trim() ?? "";
  const fromEmail = process.env.BREVO_FROM_EMAIL?.trim() ?? "";
  const fromName = process.env.BREVO_FROM_NAME?.trim() || DEFAULT_FROM_NAME;

  if (!apiKey || PLACEHOLDER_KEYS.has(apiKey)) {
    return null;
  }

  if (!fromEmail || PLACEHOLDER_FROM.has(fromEmail)) {
    return null;
  }

  return { apiKey, fromEmail, fromName };
}

export function isResendConfigured(): boolean {
  return getBrevoConfig() !== null;
}

export function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeCtaUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // Fall through to safe site origin
  }
  return getSiteUrl();
}

export function renderKestrelEmailHtml(params: {
  title: string;
  preheader?: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const safeTitle = escapeEmailHtml(params.title);
  const safePreheader = params.preheader
    ? escapeEmailHtml(params.preheader)
    : safeTitle;
  const safeFooter = escapeEmailHtml(
    params.footerNote ??
      "Kestrel CRM · Enterprise 24/7 AI Sales & Support Platform"
  );

  const ctaSection =
    params.ctaLabel && params.ctaUrl
      ? `<div style="margin:24px 0 8px;">
          <a href="${escapeEmailHtml(sanitizeCtaUrl(params.ctaUrl))}"
             style="display:inline-block;background-color:#713B4B;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:11px 20px;border-radius:6px;">
            ${escapeEmailHtml(params.ctaLabel)}
          </a>
        </div>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${safeTitle}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F7F6F6;color:#1F1A1C;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${safePreheader}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E6E1E3;border-radius:8px;overflow:hidden;">
            <tr>
              <td style="padding:20px 24px;border-bottom:1px solid #E6E1E3;">
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="width:28px;height:28px;background-color:#713B4B;border-radius:6px;color:#FFFFFF;font-weight:700;font-size:14px;text-align:center;vertical-align:middle;">
                      K
                    </td>
                    <td style="padding-left:10px;font-size:15px;font-weight:700;color:#1F1A1C;">
                      Kestrel CRM
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;font-weight:700;color:#1F1A1C;">
                  ${safeTitle}
                </h1>
                <div style="font-size:14px;line-height:1.6;color:#473E42;">
                  ${params.bodyHtml}
                </div>
                ${ctaSection}
              </td>
            </tr>
            <tr>
              <td style="padding:14px 24px;background-color:#F7F6F6;border-top:1px solid #E6E1E3;font-size:12px;color:#645A5E;">
                ${safeFooter}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendTransactionalEmail(
  input: SendTransactionalEmailInput
): Promise<SendTransactionalEmailResult> {
  const config = getBrevoConfig();

  if (!config) {
    console.warn(
      "[Brevo] Email skipped: configure BREVO_API_KEY and a verified BREVO_FROM_EMAIL to enable transactional emails."
    );
    return {
      ok: false,
      skipped: true,
      error: "BREVO_API_KEY or BREVO_FROM_EMAIL is not configured.",
    };
  }

  const recipients = Array.isArray(input.to) ? input.to : [input.to];
  const cleanRecipients = recipients
    .map((r) => r.trim())
    .filter(Boolean)
    .map((email) => ({ email }));

  if (cleanRecipients.length === 0) {
    return {
      ok: false,
      skipped: true,
      error: "At least one recipient email address is required.",
    };
  }

  const replyToEmail = input.replyTo?.trim();

  try {
    const response = await fetch(BREVO_ENDPOINT, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": config.apiKey,
      },
      body: JSON.stringify({
        sender: {
          name: config.fromName,
          email: config.fromEmail,
        },
        to: cleanRecipients,
        subject: input.subject,
        htmlContent: input.html,
        ...(input.text ? { textContent: input.text } : {}),
        ...(replyToEmail ? { replyTo: { email: replyToEmail } } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });

    const data = (await response.json().catch(() => ({}))) as {
      messageId?: string;
      message?: string;
      code?: string;
      error?: string;
    };

    if (!response.ok || !data.messageId) {
      const errorMessage =
        data.message ||
        data.error ||
        `Brevo API returned HTTP ${response.status}.`;
      console.error("[Brevo] Failed to send email:", errorMessage);
      return {
        ok: false,
        skipped: false,
        error: errorMessage,
      };
    }

    return {
      ok: true,
      skipped: false,
      id: data.messageId,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Network error calling Brevo API.";
    console.error("[Brevo] Request error:", message);
    return {
      ok: false,
      skipped: false,
      error: message,
    };
  }
}

export async function sendWorkspaceInviteEmail(params: {
  toEmail: string;
  inviteeName: string;
  workspaceName: string;
  roleLabel: string;
  inviterName?: string;
  loginUrl?: string;
}): Promise<SendTransactionalEmailResult> {
  const safeInvitee = escapeEmailHtml(params.inviteeName);
  const safeWorkspace = escapeEmailHtml(params.workspaceName);
  const safeRole = escapeEmailHtml(params.roleLabel);
  const safeInviter = params.inviterName
    ? escapeEmailHtml(params.inviterName)
    : "Your workspace administrator";

  const targetUrl = params.loginUrl ?? `${getSiteUrl()}/login`;
  const html = renderKestrelEmailHtml({
    title: `You're invited to ${params.workspaceName}`,
    preheader: `${safeInviter} invited you to join ${params.workspaceName} on Kestrel CRM.`,
    bodyHtml: `<p style="margin:0 0 12px;">Hi ${safeInvitee},</p>
      <p style="margin:0 0 12px;">${safeInviter} has invited you to join <strong>${safeWorkspace}</strong> on Kestrel CRM as a <strong>${safeRole}</strong>.</p>
      <p style="margin:0;">Sign in using <strong>${escapeEmailHtml(params.toEmail)}</strong> to activate your seat automatically.</p>`,
    ctaLabel: "Accept Invitation",
    ctaUrl: targetUrl,
  });

  return sendTransactionalEmail({
    to: params.toEmail,
    subject: `Invitation to join ${params.workspaceName} on Kestrel CRM`,
    html,
  });
}

export async function sendWorkspaceWelcomeEmail(params: {
  toEmail: string;
  ownerName: string;
  workspaceName: string;
  workspaceUrl?: string;
}): Promise<SendTransactionalEmailResult> {
  const safeOwner = escapeEmailHtml(params.ownerName);
  const safeWorkspace = escapeEmailHtml(params.workspaceName);
  const targetUrl = params.workspaceUrl ?? getSiteUrl();

  const html = renderKestrelEmailHtml({
    title: `Welcome to ${params.workspaceName}`,
    preheader: `Your Kestrel CRM workspace is provisioned and ready.`,
    bodyHtml: `<p style="margin:0 0 12px;">Hi ${safeOwner},</p>
      <p style="margin:0 0 12px;">Your enterprise AI CRM workspace <strong>${safeWorkspace}</strong> has been provisioned with Super Admin access, Kestrel Concierge defaults, and RAG knowledge pipelines.</p>
      <p style="margin:0;">Open your dashboard to upload knowledge sources, invite your team, and connect Slack or n8n workflows.</p>`,
    ctaLabel: "Open Workspace",
    ctaUrl: targetUrl,
  });

  return sendTransactionalEmail({
    to: params.toEmail,
    subject: `${params.workspaceName} is live on Kestrel CRM`,
    html,
  });
}
