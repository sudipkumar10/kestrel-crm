import type { Metadata } from "next";
import { Plus_Jakarta_Sans, DM_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/app-providers";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { AppShell } from "@/components/layout/app-shell";
import { getCurrentWorkspaceContext } from "@/lib/workspace-context";

export const dynamic = "force-dynamic";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["500", "600", "700"],
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Kestrel CRM — 24/7 AI Sales & Support Platform",
  description:
    "Enterprise 24/7 AI Sales & Support CRM workspace with pipeline management, omnichannel inbox, knowledge base, and automation.",
  openGraph: {
    title: "Kestrel CRM — 24/7 AI Sales & Support Platform",
    description:
      "Enterprise 24/7 AI Sales & Support CRM workspace with pipeline management, omnichannel inbox, knowledge base, and automation.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kestrel CRM — 24/7 AI Sales & Support Platform",
    description:
      "Enterprise 24/7 AI Sales & Support CRM workspace with pipeline management, omnichannel inbox, knowledge base, and automation.",
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const workspaceContext = await getCurrentWorkspaceContext();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${jakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <body suppressHydrationWarning className="min-h-screen bg-background text-foreground">
        <AppProviders>
          <WorkspaceProvider initialContext={workspaceContext}>
            <AppShell>{children}</AppShell>
          </WorkspaceProvider>
        </AppProviders>
      </body>
    </html>
  );
}
