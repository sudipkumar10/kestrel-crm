const PLACEHOLDER_VALUES = new Set([
  "",
  "MY_SUPABASE_URL",
  "YOUR_SUPABASE_URL",
  "MY_SUPABASE_ANON_KEY",
  "YOUR_SUPABASE_ANON_KEY",
  "MY_SUPABASE_SERVICE_ROLE_KEY",
  "YOUR_SUPABASE_SERVICE_ROLE_KEY",
]);

function cleanEnvValue(value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (PLACEHOLDER_VALUES.has(trimmed)) {
    return "";
  }
  return trimmed;
}

export function getSupabasePublicEnv(): {
  url: string;
  anonKey: string;
} {
  return {
    url: cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL),
    anonKey: cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabasePublicEnv();
  return (
    (url.startsWith("https://") || url.startsWith("http://")) &&
    anonKey.length > 0
  );
}

export function getSupabaseServiceRoleKey(): string {
  return cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function isSupabaseAdminConfigured(): boolean {
  return isSupabaseConfigured() && getSupabaseServiceRoleKey().length > 0;
}
