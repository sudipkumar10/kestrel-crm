import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm supabaseConfigured={isSupabaseConfigured()} />;
}
