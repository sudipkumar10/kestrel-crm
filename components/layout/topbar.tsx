"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  Check,
  ChevronsUpDown,
  LogOut,
  Menu,
  MessageSquareCode,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  User,
} from "lucide-react";
import { useUiStore } from "@/stores/ui-store";
import { useNotifications } from "@/hooks/use-crm-data";
import { useWorkspaceContext } from "@/components/providers/workspace-provider";
import { getNavItemByPath } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function Topbar() {
  const pathname = usePathname();
  const currentNav = getNavItemByPath(pathname);

  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const setMobileSidebarOpen = useUiStore((s) => s.setMobileSidebarOpen);
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const setSearchDialogOpen = useUiStore((s) => s.setSearchDialogOpen);
  const setAddSourceDialogOpen = useUiStore((s) => s.setAddSourceDialogOpen);
  const setNotificationsDrawerOpen = useUiStore(
    (s) => s.setNotificationsDrawerOpen
  );

  const {
    isDemoMode,
    user,
    memberships,
    activeWorkspace: serverActiveWorkspace,
    switchWorkspace,
    signOut,
  } = useWorkspaceContext();

  const { data: notifications } = useNotifications();
  const unreadCount = notifications.filter((n) => !n.read).length;

  const activeWorkspace =
    memberships.find((w) => w.workspaceId === activeWorkspaceId) ??
    serverActiveWorkspace ??
    memberships[0] ??
    null;

  const userName = user?.fullName ?? "Marcus Vance";
  const userEmail = user?.email ?? "marcus.vance@kestrelcrm.io";
  const userInitials = user?.initials ?? "MV";

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchDialogOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setSearchDialogOpen]);

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-card px-4 sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(true)}
          className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted lg:hidden cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Building2 className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
              <span className="max-w-[140px] sm:max-w-[190px] truncate">
                {activeWorkspace?.name ?? "Select Workspace"}
              </span>
              {activeWorkspace && (
                <span className="hidden sm:inline text-muted-foreground">
                  · {activeWorkspace.planLabel}
                </span>
              )}
              <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel className="flex items-center justify-between">
              <span>Switch Workspace</span>
              {isDemoMode && (
                <span className="text-[10px] font-normal text-muted-foreground">
                  Demo Mode
                </span>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {memberships.map((ws) => (
              <DropdownMenuItem
                key={ws.workspaceId}
                onClick={() => void switchWorkspace(ws.workspaceId)}
                className="justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">
                    {ws.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {ws.region} · {ws.planLabel}
                  </p>
                </div>
                {ws.workspaceId === activeWorkspace?.workspaceId && (
                  <Check className="h-4 w-4 shrink-0 text-primary dark:text-[#D18B9F]" />
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <span
          className="hidden md:inline-block text-sm text-muted-foreground"
          aria-hidden="true"
        >
          /
        </span>
        <span className="hidden md:inline-block truncate text-sm font-medium text-foreground">
          {currentNav.label}
        </span>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => setSearchDialogOpen(true)}
          className="hidden sm:flex h-9 w-48 lg:w-64 items-center justify-between gap-2 rounded-md border border-border bg-background px-3 text-xs text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Search CRM, threads, docs...</span>
          </span>
          <kbd className="hidden lg:inline-block font-mono text-[10px] text-muted-foreground">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => setSearchDialogOpen(true)}
          className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:text-foreground sm:hidden cursor-pointer"
          aria-label="Search"
        >
          <Search className="h-4 w-4" />
        </button>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="hidden md:inline-flex"
        >
          <Link href="/ai/playground">
            <MessageSquareCode className="h-3.5 w-3.5" />
            <span>Test Playground</span>
          </Link>
        </Button>

        <Button
          type="button"
          size="sm"
          onClick={() => setAddSourceDialogOpen(true)}
          className="hidden sm:inline-flex"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Knowledge Source</span>
        </Button>

        <button
          type="button"
          onClick={() => setNotificationsDrawerOpen(true)}
          className="relative flex h-9 w-9 items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Notifications (${unreadCount} unread)`}
          title="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-semibold text-primary-foreground tabular-nums">
              {unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={
            theme === "light" ? "Switch to dark mode" : "Switch to light mode"
          }
          title={
            theme === "light" ? "Switch to dark mode" : "Switch to light mode"
          }
        >
          {theme === "light" ? (
            <Moon className="h-4 w-4" />
          ) : (
            <Sun className="h-4 w-4" />
          )}
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-9 items-center gap-2 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="User profile menu"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded bg-primary text-[11px] font-semibold text-primary-foreground">
                {userInitials}
              </span>
              <span className="hidden xl:inline whitespace-nowrap">
                {userName}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-foreground">
                  {userName}
                </span>
                <span className="text-xs font-normal text-muted-foreground truncate">
                  {userEmail}
                </span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/admin/team">
                <User className="h-4 w-4 text-muted-foreground" />
                <span>Team & Roles</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/settings">
                <Settings className="h-4 w-4 text-muted-foreground" />
                <span>Workspace Settings</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={toggleTheme}>
              {theme === "light" ? (
                <Moon className="h-4 w-4 text-muted-foreground" />
              ) : (
                <Sun className="h-4 w-4 text-muted-foreground" />
              )}
              <span>
                {theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
              </span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {isDemoMode ? (
              <DropdownMenuItem asChild>
                <Link href="/login">
                  <LogOut className="h-4 w-4 text-muted-foreground" />
                  <span>Sign In / Switch Account</span>
                </Link>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={() => void signOut()}>
                <LogOut className="h-4 w-4 text-muted-foreground" />
                <span>Sign Out</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
