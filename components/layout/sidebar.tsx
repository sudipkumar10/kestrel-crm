"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Moon,
  Settings,
  Sun,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_SECTIONS } from "@/lib/navigation";
import { useUiStore } from "@/stores/ui-store";
import { useWorkspaceContext } from "@/components/providers/workspace-provider";
import type { WorkspaceMemberRole } from "@/types/database";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

function getRoleDisplayLabel(role: WorkspaceMemberRole | null): string {
  switch (role) {
    case "super_admin":
      return "Super Admin";
    case "team_admin":
      return "Team Admin";
    case "sales_manager":
      return "Sales Manager";
    case "ai_engineer":
      return "AI Engineer";
    case "support_agent":
      return "Support Agent";
    default:
      return "Workspace Owner";
  }
}

function BrandMark({ collapsed }: { collapsed: boolean }) {
  return (
    <Link
      href="/"
      className={cn(
        "flex items-center gap-2.5 overflow-hidden whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md",
        collapsed ? "justify-center" : ""
      )}
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground font-semibold text-sm tracking-tight">
        K
      </div>
      {!collapsed && (
        <span className="font-display text-base font-bold tracking-tight text-foreground">
          Kestrel
        </span>
      )}
    </Link>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebarCollapsed = useUiStore((s) => s.toggleSidebarCollapsed);
  const mobileSidebarOpen = useUiStore((s) => s.mobileSidebarOpen);
  const setMobileSidebarOpen = useUiStore((s) => s.setMobileSidebarOpen);
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const { user, activeRole, signOut } = useWorkspaceContext();
  const [signedOutNotice, setSignedOutNotice] = React.useState(false);

  const userName = user?.fullName ?? "Workspace User";
  const userInitials = user?.initials ?? "U";
  const userRoleLabel = getRoleDisplayLabel(activeRole);

  const renderNavContent = (isMobileDrawer: boolean) => {
    const collapsed = isMobileDrawer ? false : sidebarCollapsed;

    return (
      <div className="flex h-full flex-col bg-card text-card-foreground">
        <div
          className={cn(
            "flex h-14 shrink-0 items-center border-b border-border px-3",
            collapsed ? "justify-center" : "justify-between px-4"
          )}
        >
          <BrandMark collapsed={collapsed} />
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            !collapsed && (
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {!isMobileDrawer && collapsed && (
          <div className="flex justify-center border-b border-border py-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={toggleSidebarCollapsed}
                  className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                  aria-label="Expand sidebar"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Expand sidebar</TooltipContent>
            </Tooltip>
          </div>
        )}

        <nav
          aria-label="Primary Sidebar"
          className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5"
        >
          {NAV_SECTIONS.map((section) => (
            <div key={section.id} className="space-y-1">
              {!collapsed ? (
                <div className="px-2.5 pb-1 text-[11px] font-semibold tracking-[0.06em] text-muted-foreground">
                  {section.label}
                </div>
              ) : (
                <div
                  className="mx-2 my-1 h-px bg-border"
                  aria-hidden="true"
                />
              )}

              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname === item.href ||
                        pathname.startsWith(item.href + "/");

                  const linkNode = (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => {
                        if (isMobileDrawer) setMobileSidebarOpen(false);
                      }}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        collapsed && "justify-center px-0 py-2.5",
                        isActive
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                      aria-current={isActive ? "page" : undefined}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive
                            ? "text-primary-foreground"
                            : "text-muted-foreground group-hover:text-foreground"
                        )}
                      />
                      {!collapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </Link>
                  );

                  if (collapsed) {
                    return (
                      <Tooltip key={item.href}>
                        <TooltipTrigger asChild>{linkNode}</TooltipTrigger>
                        <TooltipContent side="right">
                          {item.label}
                        </TooltipContent>
                      </Tooltip>
                    );
                  }

                  return linkNode;
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-border p-3">
          {!collapsed ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/12 text-xs font-semibold text-primary dark:bg-primary/25 dark:text-[#E5B8C4]">
                  {userInitials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {userName}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {userRoleLabel}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-1 pt-1">
                <Link
                  href="/admin/settings"
                  onClick={() => {
                    if (isMobileDrawer) setMobileSidebarOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Settings</span>
                </Link>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                    aria-label={
                      theme === "light"
                        ? "Switch to dark mode"
                        : "Switch to light mode"
                    }
                    title={
                      theme === "light"
                        ? "Switch to dark mode"
                        : "Switch to light mode"
                    }
                  >
                    {theme === "light" ? (
                      <Moon className="h-3.5 w-3.5" />
                    ) : (
                      <Sun className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await signOut();
                      if (res.demoMode) {
                        setSignedOutNotice(true);
                        setTimeout(() => setSignedOutNotice(false), 2600);
                      }
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                    aria-label="Sign out"
                    title="Sign out"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {signedOutNotice && (
                <p className="text-[11px] text-primary dark:text-[#E5B8C4]">
                  Demo mode active —{" "}
                  <Link href="/login" className="underline">
                    open sign-in
                  </Link>
                  .
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    href="/admin/settings"
                    className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/12 text-xs font-semibold text-primary dark:bg-primary/25 dark:text-[#E5B8C4]"
                  >
                    {userInitials}
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">
                  {userName} · {userRoleLabel}
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                    aria-label="Toggle theme"
                  >
                    {theme === "light" ? (
                      <Moon className="h-4 w-4" />
                    ) : (
                      <Sun className="h-4 w-4" />
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  {theme === "light" ? "Dark Mode" : "Light Mode"}
                </TooltipContent>
              </Tooltip>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={cn(
          "hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 border-r border-border bg-card transition-[width] duration-200",
          sidebarCollapsed ? "lg:w-[68px]" : "lg:w-[252px]"
        )}
      >
        {renderNavContent(false)}
      </aside>

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-[264px] border-r border-border bg-card shadow-xl">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
