import {
  BarChart3,
  BookOpen,
  Bot,
  CheckSquare,
  CreditCard,
  Inbox,
  Kanban,
  LayoutDashboard,
  MessageSquareCode,
  Plug,
  Settings,
  ShieldCheck,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  section: string;
  phase: string;
}

export interface NavSection {
  id: string;
  label: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    id: "main",
    label: "MAIN",
    items: [
      {
        label: "Dashboard",
        href: "/",
        icon: LayoutDashboard,
        section: "MAIN",
        phase: "Phase 2 · Command Center",
      },
      {
        label: "Analytics & Reports",
        href: "/analytics",
        icon: BarChart3,
        section: "MAIN",
        phase: "Phase 2 · Telemetry & Attribution",
      },
    ],
  },
  {
    id: "crm",
    label: "CRM",
    items: [
      {
        label: "Contacts & Leads",
        href: "/crm/contacts",
        icon: Users,
        section: "CRM",
        phase: "Phase 3 · Lead Directory",
      },
      {
        label: "Deals Pipeline",
        href: "/crm/deals",
        icon: Kanban,
        section: "CRM",
        phase: "Phase 3 · Revenue Pipeline",
      },
      {
        label: "Conversations Inbox",
        href: "/crm/inbox",
        icon: Inbox,
        section: "CRM",
        phase: "Phase 4 · Omnichannel Handoff",
      },
      {
        label: "Tasks & Activities",
        href: "/crm/tasks",
        icon: CheckSquare,
        section: "CRM",
        phase: "Phase 3 · Follow-up Queue",
      },
    ],
  },
  {
    id: "ai-knowledge",
    label: "AI & KNOWLEDGE",
    items: [
      {
        label: "Knowledge Base",
        href: "/ai/knowledge-base",
        icon: BookOpen,
        section: "AI & KNOWLEDGE",
        phase: "Phase 5 · RAG Corpus",
      },
      {
        label: "AI Agent Persona",
        href: "/ai/persona",
        icon: Bot,
        section: "AI & KNOWLEDGE",
        phase: "Phase 5 · Prompt & Guardrails",
      },
      {
        label: "Test Playground",
        href: "/ai/playground",
        icon: MessageSquareCode,
        section: "AI & KNOWLEDGE",
        phase: "Phase 5 · Retrieval Sandbox",
      },
    ],
  },
  {
    id: "automation",
    label: "AUTOMATION",
    items: [
      {
        label: "n8n Workflows",
        href: "/automation/workflows",
        icon: Workflow,
        section: "AUTOMATION",
        phase: "Phase 6 · Orchestration",
      },
      {
        label: "Slack & Integrations",
        href: "/automation/integrations",
        icon: Plug,
        section: "AUTOMATION",
        phase: "Phase 6 · Channel Routing",
      },
    ],
  },
  {
    id: "admin",
    label: "ADMIN",
    items: [
      {
        label: "Team & Roles",
        href: "/admin/team",
        icon: ShieldCheck,
        section: "ADMIN",
        phase: "Phase 6 · Access Control",
      },
      {
        label: "Billing & Plans",
        href: "/admin/billing",
        icon: CreditCard,
        section: "ADMIN",
        phase: "Phase 6 · Quotas & Invoices",
      },
      {
        label: "Settings",
        href: "/admin/settings",
        icon: Settings,
        section: "ADMIN",
        phase: "Phase 1 · Workspace Preferences",
      },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((s) => s.items);

export function getNavItemByPath(pathname: string): NavItem {
  const exact = ALL_NAV_ITEMS.find((item) => item.href === pathname);
  if (exact) return exact;
  const prefix = ALL_NAV_ITEMS.find(
    (item) => item.href !== "/" && pathname.startsWith(item.href)
  );
  return prefix ?? ALL_NAV_ITEMS[0];
}
