const PLACEHOLDER_ORIGINS = new Set([
  "",
  "MY_APP_URL",
  "YOUR_APP_URL",
  "MY_SITE_URL",
  "YOUR_SITE_URL",
]);

export interface HeaderReader {
  get(name: string): string | null;
}

function normalizeOrigin(raw: string | undefined | null): string | null {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed || PLACEHOLDER_ORIGINS.has(trimmed)) {
    return null;
  }

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function firstHeaderValue(value: string | null | undefined): string {
  if (!value) return "";
  return value.split(",")[0]?.trim() ?? "";
}

/**
 * Dynamically resolves the active application origin without hardcoding localhost:3000.
 * - Browser: window.location.origin
 * - Server: NEXT_PUBLIC_SITE_URL -> APP_URL -> x-forwarded-proto/host -> host
 */
export function getSiteUrl(requestHeaders?: HeaderReader | null): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, "");
  }

  const explicitSiteUrl = normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL);
  if (explicitSiteUrl) {
    return explicitSiteUrl;
  }

  const resolveFromHeaders = (onlyNonLocal: boolean): string | null => {
    if (!requestHeaders) return null;
    const forwardedHost = firstHeaderValue(
      requestHeaders.get("x-forwarded-host")
    );
    const host = forwardedHost || firstHeaderValue(requestHeaders.get("host"));
    if (!host || /[\s\\/@]/.test(host)) return null;

    const isLocalHost =
      host.startsWith("localhost") ||
      host.startsWith("127.0.0.1") ||
      host.startsWith("[::1]");

    if (onlyNonLocal && isLocalHost) {
      return null;
    }

    const forwardedProto = firstHeaderValue(
      requestHeaders.get("x-forwarded-proto")
    ).toLowerCase();
    const proto =
      forwardedProto === "http" || forwardedProto === "https"
        ? forwardedProto
        : isLocalHost
        ? "http"
        : "https";

    return normalizeOrigin(`${proto}://${host}`);
  };

  const activeProxyOrigin = resolveFromHeaders(true);
  if (activeProxyOrigin) {
    return activeProxyOrigin;
  }

  const appUrlOrigin = normalizeOrigin(process.env.APP_URL);
  if (appUrlOrigin) {
    return appUrlOrigin;
  }

  return resolveFromHeaders(false) ?? "http://localhost:3000";
}

export function getSafeNextPath(
  rawNext: string | null | undefined,
  fallback = "/"
): string {
  if (
    !rawNext ||
    !rawNext.startsWith("/") ||
    rawNext.startsWith("//") ||
    rawNext.startsWith("/\\")
  ) {
    return fallback;
  }
  return rawNext;
}
