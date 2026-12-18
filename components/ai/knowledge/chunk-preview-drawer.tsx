"use client";

import * as React from "react";
import {
  FileText,
  Layers,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useKnowledgeChunks, useKnowledgeSources } from "@/hooks/use-crm-data";
import { useUiStore } from "@/stores/ui-store";
import { getChunksForSource } from "@/lib/ai-simulator";
import { Button } from "@/components/ui/button";

interface ChunkPreviewDrawerProps {
  onResync: (id: string) => void;
  onRemove: (id: string) => void;
}

export function ChunkPreviewDrawer({
  onResync,
  onRemove,
}: ChunkPreviewDrawerProps) {
  const { data: sources } = useKnowledgeSources();
  const { data: chunksBySource } = useKnowledgeChunks();

  const selectedSourceId = useUiStore((s) => s.selectedKnowledgeSourceId);
  const setSelectedSourceId = useUiStore(
    (s) => s.setSelectedKnowledgeSourceId
  );

  const source = React.useMemo(
    () => sources.find((s) => s.id === selectedSourceId) ?? null,
    [sources, selectedSourceId]
  );

  React.useEffect(() => {
    if (!source) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedSourceId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [source, setSelectedSourceId]);

  if (!source) return null;

  const chunks = getChunksForSource(source, chunksBySource);

  const handleDelete = () => {
    const id = source.id;
    setSelectedSourceId(null);
    onRemove(id);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={() => setSelectedSourceId(null)}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-label={`Indexed chunks for ${source.title}`}
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border bg-card text-card-foreground shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-5">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-primary dark:text-[#D18B9F]">
              <Layers className="h-3.5 w-3.5" />
              <span>Vector Chunks Inspector</span>
            </div>
            <h2 className="font-display text-base font-semibold text-foreground leading-snug">
              {source.title}
            </h2>
            <p className="font-mono text-[11px] text-muted-foreground truncate">
              {source.urlOrPath}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSelectedSourceId(null)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            aria-label="Close chunk preview drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 border-b border-border bg-muted/25 px-6 py-3.5 text-xs">
          <div>
            <p className="text-muted-foreground">Status</p>
            <p className="mt-0.5 font-semibold text-foreground">
              {source.status === "Auto-synced"
                ? "Indexed · Auto-sync"
                : source.status}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Total Chunks</p>
            <p className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
              {source.chunks.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Last Synced</p>
            <p className="mt-0.5 font-mono tabular-nums text-foreground">
              {source.lastSyncedAt}
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Sample Indexed Segments ({chunks.length})</span>
            <span className="font-mono">512-token sliding window</span>
          </div>

          {chunks.length > 0 ? (
            chunks.map((chunk) => (
              <div
                key={chunk.id}
                className="rounded-lg border border-border bg-background p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-primary dark:text-[#E5B8C4]">
                      Chunk #{chunk.chunkIndex}
                    </span>
                    <span className="text-muted-foreground">·</span>
                    <span className="rounded border border-border bg-muted/50 px-1.5 py-0.5 font-medium text-foreground">
                      {chunk.sectionTag}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono tabular-nums text-muted-foreground">
                    <span>{chunk.tokens} tok</span>
                    <span>·</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {Math.round(chunk.similarity * 100)}% sim
                    </span>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-foreground">
                  {chunk.text}
                </p>
              </div>
            ))
          ) : (
            <div className="rounded-lg border border-dashed border-border p-8 text-center space-y-2">
              <FileText className="mx-auto h-6 w-6 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">
                No indexed chunks available
              </p>
              <p className="text-xs text-muted-foreground">
                {source.status === "Error"
                  ? "This source encountered an authentication or crawl error. Click Re-sync to refresh vector embeddings."
                  : "Vector chunking is still in progress."}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2.5 border-t border-border px-6 py-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDelete}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remove Source</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onResync(source.id)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Re-sync Vector Index</span>
          </Button>
        </div>
      </aside>
    </div>
  );
}
