"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  GripVertical,
} from "lucide-react";
import type { DealItem, DealStage } from "@/types/crm";

export const PIPELINE_STAGES: DealStage[] = [
  "New Lead",
  "Qualified",
  "Proposal Sent",
  "Negotiation",
  "Closed Won",
];

interface DealsKanbanProps {
  deals: DealItem[];
  onMoveDeal: (dealId: string, nextStage: DealStage, position?: number) => void;
  onSelectDeal: (deal: DealItem) => void;
}

function DealCardContent({
  deal,
  isOverlay = false,
  onMoveDeal,
  onSelectDeal,
}: {
  deal: DealItem;
  isOverlay?: boolean;
  onMoveDeal?: (dealId: string, nextStage: DealStage) => void;
  onSelectDeal?: (deal: DealItem) => void;
}) {
  const stageIdx = PIPELINE_STAGES.indexOf(deal.stage);
  const prevStage = stageIdx > 0 ? PIPELINE_STAGES[stageIdx - 1] : null;
  const nextStage =
    stageIdx < PIPELINE_STAGES.length - 1
      ? PIPELINE_STAGES[stageIdx + 1]
      : null;

  return (
    <div
      onClick={() => onSelectDeal?.(deal)}
      className={`rounded-lg border bg-card p-3.5 text-card-foreground transition-colors ${
        isOverlay
          ? "border-primary shadow-lg ring-2 ring-primary/25 cursor-grabbing"
          : "border-border hover:border-primary/40 cursor-pointer"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-primary dark:text-[#D18B9F] truncate">
            {deal.company}
          </p>
          <h3 className="mt-0.5 text-sm font-semibold text-foreground leading-snug line-clamp-2">
            {deal.title}
          </h3>
        </div>
        <GripVertical className="h-4 w-4 shrink-0 text-muted-foreground/60" />
      </div>

      <p className="mt-1.5 text-[11px] text-muted-foreground truncate">
        {deal.contactName} · {deal.niche}
      </p>

      <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-xs">
        <span className="font-mono font-semibold tabular-nums text-foreground">
          ${deal.value.toLocaleString()}
        </span>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
          {deal.probability}% prob
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="truncate">{deal.owner}</span>
        {deal.aiAssisted ? (
          <span className="inline-flex items-center gap-1 text-primary dark:text-[#D18B9F] shrink-0">
            <Bot className="h-3 w-3" />
            <span>AI</span>
          </span>
        ) : (
          <span className="shrink-0">Direct</span>
        )}
      </div>

      {/* Accessible fallback stage-move controls */}
      {!isOverlay && onMoveDeal && (
        <div
          className="mt-2.5 flex items-center justify-between gap-1 border-t border-border/70 pt-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            disabled={!prevStage}
            onClick={() => prevStage && onMoveDeal(deal.id, prevStage)}
            title={prevStage ? `Move back to ${prevStage}` : "First stage"}
            aria-label={
              prevStage
                ? `Move ${deal.title} to ${prevStage}`
                : "No previous stage"
            }
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <ArrowLeft className="h-3 w-3" />
            <span>Back</span>
          </button>

          <select
            value={deal.stage}
            onChange={(e) => onMoveDeal(deal.id, e.target.value as DealStage)}
            aria-label={`Change stage for ${deal.title}`}
            className="h-6 rounded border border-border bg-background px-1.5 text-[11px] text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          >
            {PIPELINE_STAGES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!nextStage}
            onClick={() => nextStage && onMoveDeal(deal.id, nextStage)}
            title={nextStage ? `Advance to ${nextStage}` : "Final stage"}
            aria-label={
              nextStage
                ? `Move ${deal.title} to ${nextStage}`
                : "No next stage"
            }
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <span>Next</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}

function DraggableDealCard({
  deal,
  onMoveDeal,
  onSelectDeal,
}: {
  deal: DealItem;
  onMoveDeal: (dealId: string, nextStage: DealStage) => void;
  onSelectDeal: (deal: DealItem) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: deal.id,
      data: { deal },
    });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.35 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="touch-none"
    >
      <DealCardContent
        deal={deal}
        onMoveDeal={onMoveDeal}
        onSelectDeal={onSelectDeal}
      />
    </div>
  );
}

function DroppableStageColumn({
  stage,
  deals,
  onMoveDeal,
  onSelectDeal,
}: {
  stage: DealStage;
  deals: DealItem[];
  onMoveDeal: (dealId: string, nextStage: DealStage) => void;
  onSelectDeal: (deal: DealItem) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: stage,
  });

  const stageTotal = deals.reduce((sum, d) => sum + d.value, 0);

  return (
    <div
      ref={setNodeRef}
      className={`flex flex-col rounded-lg border p-3 transition-colors min-h-[340px] ${
        isOver
          ? "border-primary bg-primary/8 dark:bg-primary/15"
          : "border-border bg-muted/25"
      }`}
    >
      <div className="flex items-center justify-between border-b border-border pb-2.5 mb-3">
        <div>
          <h2 className="text-xs font-semibold text-foreground">{stage}</h2>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
            {deals.length} {deals.length === 1 ? "deal" : "deals"} · $
            {(stageTotal / 1000).toFixed(0)}k
          </p>
        </div>
        <span
          className={`h-2 w-2 rounded-full ${
            stage === "Closed Won"
              ? "bg-emerald-500"
              : stage === "Negotiation"
              ? "bg-primary"
              : "bg-muted-foreground/40"
          }`}
          aria-hidden="true"
        />
      </div>

      <div className="space-y-2.5 flex-1">
        {deals.length > 0 ? (
          deals.map((deal) => (
            <DraggableDealCard
              key={deal.id}
              deal={deal}
              onMoveDeal={onMoveDeal}
              onSelectDeal={onSelectDeal}
            />
          ))
        ) : (
          <div className="flex h-24 items-center justify-center rounded-md border border-dashed border-border text-[11px] text-muted-foreground">
            Drop deal here
          </div>
        )}
      </div>
    </div>
  );
}

export function DealsKanban({
  deals,
  onMoveDeal,
  onSelectDeal,
}: DealsKanbanProps) {
  const [activeId, setActiveId] = React.useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor)
  );

  const activeDeal = React.useMemo(
    () => deals.find((d) => d.id === activeId) ?? null,
    [deals, activeId]
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;

    const draggedId = String(active.id);
    const overId = String(over.id);

    const targetStage = PIPELINE_STAGES.includes(overId as DealStage)
      ? (overId as DealStage)
      : deals.find((d) => d.id === overId)?.stage;

    if (!targetStage) return;

    const currentDeal = deals.find((d) => d.id === draggedId);
    if (currentDeal && currentDeal.stage !== targetStage) {
      const stageCount = deals.filter((d) => d.stage === targetStage).length;
      onMoveDeal(draggedId, targetStage, stageCount);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5 items-stretch">
        {PIPELINE_STAGES.map((stage) => (
          <DroppableStageColumn
            key={stage}
            stage={stage}
            deals={deals.filter((d) => d.stage === stage)}
            onMoveDeal={onMoveDeal}
            onSelectDeal={onSelectDeal}
          />
        ))}
      </div>

      <DragOverlay>
        {activeDeal ? <DealCardContent deal={activeDeal} isOverlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}
