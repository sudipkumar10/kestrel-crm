# Brevo (Sendinblue) Email & Supabase Custom SMTP Setup

Kestrel CRM uses **Brevo** for both Supabase Authentication emails (Signup confirmation, Forgot Password, Magic Link / OTP via Brevo SMTP) and app-level transactional emails (workspace invitations and onboarding welcome emails via the Brevo v3 REST API).

---

## 1. Create a Brevo API Key

1. Sign in to [brevo.com](https://www.brevo.com) and go to **SMTP & API → API Keys**.
2. Click **Generate a new API key** (name it e.g. `Kestrel CRM Production`).
3. Copy the generated key (`xkeysib-...`).

If you have not already created an SMTP key for Supabase Auth, switch to the **SMTP** tab on the same page and generate one (`xsmtpsib-...`).

---

## 2. Verify Your Sender Email / Domain

1. In Brevo, go to **Senders, Domains & Dedicated IPs**.
2. Either add and verify an individual sender email address (quickest for testing) or authenticate your custom sending domain (`DKIM` + `DMARC` DNS records) for best deliverability in production.
3. Ensure `BREVO_FROM_EMAIL` matches a verified sender address in your Brevo account.

---

## 3. Configure Supabase Custom SMTP (Brevo)

To route Supabase Auth emails (Signup, Password Recovery, Magic Link) through Brevo:

1. Open your **Supabase Dashboard → Project Settings → Authentication → SMTP Settings**.
2. Toggle **Enable Custom SMTP** ON.
3. Enter your Brevo SMTP credentials:

| Field | Value |
| --- | --- |
| **Sender email** | `noreply@yourdomain.com` *(must be verified in Brevo)* |
| **Sender name** | `Kestrel CRM` |
| **Host** | `smtp-relay.brevo.com` |
| **Port number** | `587` *(or `465` for implicit TLS)* |
| **Username** | Your Brevo SMTP login email |
| **Password** | Your Brevo SMTP key (`xsmtpsib-...`) |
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

For server-side app emails sent by `lib/email/resend.ts` (calling `https://api.brevo.com/v3/smtp/email`), set the following server-only variables in your environment / Secrets panel (never expose `BREVO_API_KEY` to the browser):

```bash
BREVO_API_KEY="xkeysib-xxxxxxxxxxxxxxxxxxxxxxxxx"
BREVO_FROM_EMAIL="noreply@yourdomain.com"
BREVO_FROM_NAME="Kestrel CRM"
```

- `BREVO_FROM_NAME` is optional and defaults to `"Kestrel CRM"`.
- If `BREVO_API_KEY` or `BREVO_FROM_EMAIL` is missing or left as a placeholder in local development, `lib/email/resend.ts` logs a warning and returns `{ ok: false, skipped: true }` so local workflows continue without crashing.
