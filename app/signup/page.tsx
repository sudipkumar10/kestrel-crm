import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <AuthForm mode="signup" supabaseConfigured={isSupabaseConfigured()} />
    </Suspense>
  );
}
