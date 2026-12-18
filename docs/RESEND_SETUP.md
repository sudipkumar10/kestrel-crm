# Resend Email & Supabase Custom SMTP Setup

Kestrel CRM uses **Resend** for both Supabase Authentication emails (Signup confirmation, Forgot Password, Magic Link / OTP) and app-level transactional emails (workspace invitations and onboarding welcome emails).

---

## 1. Create a Resend API Key

1. Sign in to [resend.com](https://resend.com) and go to **API Keys**.
2. Click **Create API Key** (name it e.g. `Kestrel CRM Production`).
3. Give it **Sending access** (or Full access) for your domain.
4. Copy the generated key (`re_...`).

---

## 2. Verify Your Sending Domain

1. In Resend, go to **Domains → Add Domain** and enter your domain (e.g. `mail.yourdomain.com`).
2. Add the **SPF (MX/TXT)** and **DKIM (TXT)** DNS records shown by Resend at your DNS provider.
3. Click **Verify DNS Records** and wait for status **Verified**.

### Testing Limitation (`onboarding@resend.dev`)
- Before you verify your own domain, Resend restricts the sandbox sender `onboarding@resend.dev` to **only send emails to the email address registered on your Resend account**.
- Any attempt to send Signup, Forgot Password, or Magic Link emails to other team members' addresses using `onboarding@resend.dev` will fail with a Resend sandbox restriction error.
- Always verify a custom domain before testing with teammates or going live.

---

## 3. Configure Supabase Custom SMTP

To route Supabase Auth emails (Signup, Password Recovery, Magic Link) through Resend without hitting Supabase's default 2-emails/hour built-in limit:

1. Open your **Supabase Dashboard → Project Settings → Authentication → SMTP Settings**.
2. Toggle **Enable Custom SMTP** ON.
3. Enter these exact credentials:

| Field | Value |
| --- | --- |
| **Sender email** | `noreply@yourdomain.com` *(must belong to your verified Resend domain)* |
| **Sender name** | `Kestrel CRM` |
| **Host** | `smtp.resend.com` |
| **Port number** | `465` |
| **Username** | `resend` |
| **Password** | `<YOUR_RESEND_API_KEY>` (`re_...`) |
| **Minimum interval per user** | `60` seconds |

4. Click **Save** and send a test email from the Supabase SMTP panel.

---

## 4. Configure Redirect URLs in Supabase

Under **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, add your active origins:

- `https://<your-domain>/auth/callback`
- `https://<your-domain>/auth/callback?next=/reset-password`

*(For wildcard support across Cloud Run / preview environments, add `https://<your-domain>/auth/callback*`.)*

---

## 5. Set Application Environment Variables

For server-side app emails sent by `lib/email/resend.ts`, set the following server-only variables in your environment / Secrets panel (never expose `RESEND_API_KEY` to the browser):

```bash
RESEND_API_KEY="re_xxxxxxxxxxxxxxxxxxxxxxxxx"
RESEND_FROM_EMAIL="Kestrel CRM <noreply@yourdomain.com>"
```

If `RESEND_API_KEY` or `RESEND_FROM_EMAIL` is not set in local development, `lib/email/resend.ts` logs a warning and returns `{ ok: false, skipped: true }` so local workflows continue without crashing.
