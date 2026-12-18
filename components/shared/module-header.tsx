import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ModuleHeaderProps {
  section: string;
  phaseLabel: string;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  children?: React.ReactNode;
}

export function ModuleHeader({
  section,
  phaseLabel,
  title,
  description,
  actionLabel,
  actionHref,
  children,
}: ModuleHeaderProps) {
  return (
    <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1.5 max-w-2xl">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
          <span className="text-primary dark:text-[#D18B9F] font-semibold">
            {section}
          </span>
          <span aria-hidden="true">·</span>
          <span>{phaseLabel}</span>
        </div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {description}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {children}
        {actionLabel && actionHref && (
          <Button asChild size="sm">
            <Link href={actionHref}>
              <span>{actionLabel}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
