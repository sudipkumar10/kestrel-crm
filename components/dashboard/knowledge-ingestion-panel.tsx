"use client";

import * as React from "react";
import Link from "next/link";
import { Globe, Plus, RefreshCw } from "lucide-react";
import { useKnowledgeSources } from "@/hooks/use-crm-data";
import {
  useIngestKnowledgeSourceMutation,
  useResyncKnowledgeSourceMutation,
} from "@/hooks/use-crm-mutations";
import { useUiStore } from "@/stores/ui-store";
import type { KnowledgeSource } from "@/types/crm";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { QueryErrorBanner, Skeleton } from "@/components/ui/skeleton";

export function KnowledgeIngestionPanel() {
  const {
    data: sources,
    isLoading,
    isError,
    error,
    refetch,
  } = useKnowledgeSources();
  const ingestMutation = useIngestKnowledgeSourceMutation();
  const resyncMutation = useResyncKnowledgeSourceMutation();
  const setAddSourceDialogOpen = useUiStore((s) => s.setAddSourceDialogOpen);

  const [quickUrl, setQuickUrl] = React.useState("");
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const handleQuickCrawl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickUrl.trim();
    if (!trimmed) return;

    let displayTitle = trimmed;
    try {
      const parsed = new URL(
        trimmed.startsWith("http") ? trimmed : `https://${trimmed}`
      );
      displayTitle = `${parsed.hostname}${parsed.pathname === "/" ? "" : parsed.pathname}`;
    } catch {
      displayTitle = trimmed;
    }

    const newSource: KnowledgeSource = {
      id: `kb-quick-${Date.now()}`,
      title: displayTitle,
      type: "Website",
      urlOrPath: trimmed.startsWith("http") ? trimmed : `https://${trimmed}`,
      chunks: 48,
      status: "Indexed",
      lastSyncedAt: "Just now",
      sizeLabel: "18 pages",
      syncFrequency: "Daily",
    };

    ingestMutation.mutate(newSource, {
      onSuccess: () => {
        setQuickUrl("");
        setFeedback(`Indexed "${displayTitle}" into RAG knowledge base.`);
      },
    });
  };

  const handleResync = (src: KnowledgeSource) => {
    resyncMutation.mutate({
      sourceId: src.id,
      currentChunks: src.chunks,
    });
  };

  const totalChunks = sources.reduce((sum, s) => sum + s.chunks, 0);

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between pb-3">
        <div>
          <CardTitle>Knowledge Base Quick Ingestion</CardTitle>
          <CardDescription className="mt-1 tabular-nums">
            {sources.length} sources · {totalChunks.toLocaleString()} indexed
            chunks
          </CardDescription>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setAddSourceDialogOpen(true)}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Source</span>
        </Button>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col gap-4">
        <form onSubmit={handleQuickCrawl} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Globe className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={quickUrl}
              onChange={(e) => setQuickUrl(e.target.value)}
              placeholder="https://docs.company.com/pricing"
              className="pl-8 text-xs"
            />
          </div>
          <Button
            type="submit"
            size="sm"
            disabled={ingestMutation.isPending}
          >
            {ingestMutation.isPending ? "Indexing..." : "Crawl & Index"}
          </Button>
        </form>

        {feedback && (
          <p className="text-xs text-primary dark:text-[#E5B8C4]">
            {feedback}
          </p>
        )}

        {isError && (
          <QueryErrorBanner
            title="Unable to load knowledge sources"
            error={error}
            onRetry={() => void refetch()}
          />
        )}

        <div className="divide-y divide-border border-t border-border">
          {isLoading ? (
            <div className="py-3 space-y-2.5">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : sources.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <p className="text-xs font-medium text-foreground">
                No knowledge sources yet
              </p>
              <p className="mt-1 max-w-[230px] text-[11px] text-muted-foreground">
                Crawl a docs URL above or click Add Source to upload files for your AI assistant.
              </p>
            </div>
          ) : (
            sources.slice(0, 5).map((src) => {
              const statusStyle =
                src.status === "Indexed" || src.status === "Auto-synced"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : src.status === "Syncing"
                  ? "bg-amber-500/12 text-amber-700 dark:text-amber-400"
                  : "bg-destructive/10 text-destructive";

              return (
                <div
                  key={src.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">
                      {src.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {src.type} · {src.chunks.toLocaleString()} chunks ·{" "}
                      {src.lastSyncedAt}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium ${statusStyle}`}
                    >
                      {src.status === "Syncing" && (
                        <RefreshCw className="h-2.5 w-2.5 animate-spin" />
                      )}
                      {src.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleResync(src)}
                      disabled={resyncMutation.isPending}
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer disabled:opacity-50"
                      title="Re-sync source"
                      aria-label={`Re-sync ${src.title}`}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-border pt-3 text-xs">
          <span className="text-muted-foreground">
            pgvector RAG ingestion
          </span>
          <Link
            href="/ai/knowledge-base"
            className="font-medium text-primary dark:text-[#D18B9F] hover:underline"
          >
            Manage all sources
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
