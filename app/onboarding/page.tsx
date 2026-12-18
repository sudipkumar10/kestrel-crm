import { redirect } from "next/navigation";
import { getCurrentWorkspaceContext } from "@/lib/workspace-context";
import { OnboardingWizard } from "@/components/auth/onboarding-wizard";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const ctx = await getCurrentWorkspaceContext();

  if (!ctx.isDemoMode && !ctx.isAuthenticated) {
    redirect("/login");
  }

  if (!ctx.isDemoMode && ctx.memberships.length > 0) {
    redirect("/");
  }

  return (
    <OnboardingWizard
      userEmail={ctx.user?.email ?? ""}
      userName={ctx.user?.fullName ?? ""}
      isDemoMode={ctx.isDemoMode}
    />
  );
}
