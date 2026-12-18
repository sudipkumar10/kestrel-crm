"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { useUiStore } from "@/stores/ui-store";

function ThemeSynchronizer() {
  const theme = useUiStore((s) => s.theme);
  const themePreference = useUiStore((s) => s.themePreference);

  React.useEffect(() => {
    const root = document.documentElement;
    const applyResolved = (isDark: boolean) => {
      if (isDark) {
        root.classList.add("dark");
        root.style.colorScheme = "dark";
      } else {
        root.classList.remove("dark");
        root.style.colorScheme = "light";
      }
    };

    if (themePreference === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      applyResolved(mq.matches);
      const onChange = (e: MediaQueryListEvent) => applyResolved(e.matches);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    }

    applyResolved(theme === "dark");
  }, [theme, themePreference]);

  return null;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={180}>
        <ThemeSynchronizer />
        {children}
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
