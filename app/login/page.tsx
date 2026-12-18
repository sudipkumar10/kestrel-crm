import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <AuthForm mode="login" supabaseConfigured={isSupabaseConfigured()} />
    </Suspense>
  );
}
