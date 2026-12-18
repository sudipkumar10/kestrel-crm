import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getSupabasePublicEnv,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { getSafeNextPath, getSiteUrl } from "@/lib/supabase/url";
import type { Database } from "@/types/database";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const siteUrl = getSiteUrl(request.headers);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type") as EmailOtpType | null;
  const oauthError = searchParams.get("error");
  const safeNext = getSafeNextPath(searchParams.get("next"));

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(new URL(safeNext, siteUrl));
  }

  if (oauthError) {
    const loginErrUrl = new URL("/login", siteUrl);
    loginErrUrl.searchParams.set("error", "auth_callback_failed");
    return NextResponse.redirect(loginErrUrl);
  }

  const { url, anonKey } = getSupabasePublicEnv();
  const cookiesToApply: Array<{
    name: string;
    value: string;
    options?: Parameters<NextResponse["cookies"]["set"]>[2];
  }> = [];

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          cookiesToApply.push({ name, value, options });
        });
      },
    },
  });

  const redirectWithCookies = (path: string) => {
    const response = NextResponse.redirect(new URL(path, siteUrl));
    cookiesToApply.forEach(({ name, value, options }) => {
      response.cookies.set(name, value, options);
    });
    return response;
  };

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return redirectWithCookies("/login?error=auth_callback_failed");
    }
  } else if (tokenHash && otpType) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType,
    });
    if (error) {
      return redirectWithCookies("/login?error=auth_callback_failed");
    }
  } else {
    return redirectWithCookies("/login?error=missing_auth_code");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirectWithCookies("/login");
  }

  // Password recovery flows go straight to /reset-password
  const isRecoveryFlow =
    otpType === "recovery" ||
    searchParams.get("type") === "recovery" ||
    safeNext === "/reset-password" ||
    safeNext.startsWith("/reset-password?");

  if (isRecoveryFlow) {
    return redirectWithCookies("/reset-password");
  }

  // Link any pending team invitation matching this authenticated user's email
  if (user.email && isSupabaseAdminConfigured()) {
    try {
      const admin = createAdminClient();
      await admin
        .from("workspace_members")
        .update({
          user_id: user.id,
          status: "active",
          last_active_at: new Date().toISOString(),
        })
        .eq("email", user.email.toLowerCase())
        .is("user_id", null);
    } catch {
      // Non-fatal
    }
  }

  const { count } = await supabase
    .from("workspace_members")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("status", "active");

  if ((count ?? 0) === 0) {
    return redirectWithCookies("/onboarding");
  }

  return redirectWithCookies(safeNext);
}
