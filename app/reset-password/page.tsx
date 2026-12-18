import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default function ResetPasswordPage() {
  return <ResetPasswordForm supabaseConfigured={isSupabaseConfigured()} />;
}
