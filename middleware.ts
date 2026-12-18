import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { getSupabasePublicEnv, isSupabaseConfigured } from "@/lib/supabase/env";
import { getSiteUrl } from "@/lib/supabase/url";

const PROTECTED_PREFIXES = [
  "/analytics",
  "/crm",
  "/ai",
  "/automation",
  "/admin",
  "/onboarding",
];

const AUTH_ROUTES = new Set(["/login", "/signup"]);
const PUBLIC_PASSWORD_ROUTES = new Set(["/forgot-password", "/reset-password"]);

function isProtectedPath(pathname: string): boolean {
  if (pathname === "/") return true;
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function redirectWithSessionCookies(
  sourceResponse: NextResponse,
  destinationUrl: URL
): NextResponse {
  const redirectResponse = NextResponse.redirect(destinationUrl);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie.name, cookie.value, cookie);
  });
  return redirectResponse;
}

export async function middleware(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.next({ request });
  }

  if (request.nextUrl.pathname.startsWith("/api/n8n/callbacks")) {
    return NextResponse.next({ request });
  }

  const siteUrl = getSiteUrl(request.headers);
  const { pathname, search, searchParams } = request.nextUrl;

  // Safety net: if Supabase ever lands on /?code=... or /?token_hash=..., forward to /auth/callback
  if (
    pathname === "/" &&
    (searchParams.has("code") || searchParams.has("token_hash"))
  ) {
    const callbackUrl = new URL(`/auth/callback${search}`, siteUrl);
    return NextResponse.redirect(callbackUrl);
  }

  let supabaseResponse = NextResponse.next({ request });
  const { url, anonKey } = getSupabasePublicEnv();

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (
    pathname.startsWith("/auth/callback") ||
    PUBLIC_PASSWORD_ROUTES.has(pathname)
  ) {
    return supabaseResponse;
  }

  if (!user && isProtectedPath(pathname)) {
    const loginUrl = new URL("/login", siteUrl);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", `${pathname}${search}`);
    }
    return redirectWithSessionCookies(supabaseResponse, loginUrl);
  }

  if (user && AUTH_ROUTES.has(pathname)) {
    const homeUrl = new URL("/", siteUrl);
    return redirectWithSessionCookies(supabaseResponse, homeUrl);
  }

  if (user && isProtectedPath(pathname) && pathname !== "/onboarding") {
    const { count } = await supabase
      .from("workspace_members")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "active");

    if ((count ?? 0) === 0) {
      const onboardingUrl = new URL("/onboarding", siteUrl);
      return redirectWithSessionCookies(supabaseResponse, onboardingUrl);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
