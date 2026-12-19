"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Play,
  RefreshCw,
  Send,
  Workflow,
  X,
  XCircle,
} from "lucide-react";
import {
  useWebhookEndpoints,
  useWorkflowExecutions,
  useWorkflows,
} from "@/hooks/use-crm-data";
import {
  useActiveWorkspaceKey,
  useCreateWorkflowMutation,
  useTestN8nWebhookMutation,
  useUpdateWorkflowConfigMutation,
} from "@/hooks/use-crm-mutations";
import { useUiStore } from "@/stores/ui-store";
import type {
  WebhookEndpoint,
  WorkflowExecutionLog,
  WorkflowIconKey,
  WorkflowItem,
  WorkflowTriggerType,
} from "@/types/crm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface NewWorkflowModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (name: string) => void;
}

export function NewWorkflowModal({
  open,
  onOpenChange,
  onCreated,
}: NewWorkflowModalProps) {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();
  const createWorkflowMutation = useCreateWorkflowMutation();
  const idRef = React.useRef(100);

  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [triggerType, setTriggerType] =
    React.useState<WorkflowTriggerType>("Webhook");
  const [triggerLabel, setTriggerLabel] = React.useState(
    "Webhook: Qualified Deal Updated"
  );
  const [stepsText, setStepsText] = React.useState(
    "Webhook Trigger, RAG Context Pack, CRM Sync, Slack Notify"
  );
  const [slackChannel, setSlackChannel] = React.useState("#sales-leads");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    idRef.current += 1;
    const wfId = `wf-${idRef.current}`;
    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const webhookUrl = "";
    const pipelineSteps = stepsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const finalSteps =
      pipelineSteps.length > 0
        ? pipelineSteps
        : ["Webhook Trigger", "RAG Query", "CRM Sync", "Slack Notify"];

    const iconKey: WorkflowIconKey =
      triggerType === "Slack Event"
        ? "slack"
        : triggerType === "Cron / Scheduled"
        ? "clock"
        : "webhook";

    const newWf: WorkflowItem = {
      id: wfId,
      name: cleanName,
      description:
        description.trim() ||
        `Automated ${triggerType.toLowerCase()} orchestration routing context to ${slackChannel}.`,
      trigger: triggerLabel.trim() || `${triggerType}: Custom Event`,
      triggerType,
      iconKey,
      action: finalSteps.join(" -> "),
      pipelineSteps: finalSteps,
      webhookUrl,
      runsToday: 1,
      runsLast30d: 1,
      successRatePct: 100,
      avgDurationMs: 310,
      ragLatencyMs: 105,
      lastRunAt: "Just created",
      active: true,
      n8nJsonConfig: {
        id: wfId,
        name: cleanName,
        active: true,
        nodes: finalSteps.map((step, idx) => ({
          id: `n${idx + 1}`,
          type: idx === 0 ? "n8n-nodes-base.webhook" : "kestrel.pipelineNode",
          name: step,
        })),
        settings: {
          slackChannel,
          retryOnFail: true,
          maxTries: 3,
        },
      },
    };

    createWorkflowMutation.mutate(newWf, {
      onSuccess: (created) => {
        if (triggerType === "Webhook" || triggerType === "Slack Event") {
          const newEndpoint: WebhookEndpoint = {
            id: `wh-${created.id}`,
            name: `${cleanName} Hook`,
            workflowId: created.id,
            workflowName: cleanName,
            url: created.webhookUrl,
            method: "POST",
            authHeaderStatus: "HMAC-SHA256 Verified",
            requests24h: 1,
            lastCalledAt: "Just created",
            samplePayload: {
              event: `${slug || "custom"}.triggered`,
              workspace: "Kestrel Workspace",
              targetChannel: slackChannel,
            },
            simulatedResponse: {
              status: 200,
              executionId: `exec-sim-${idRef.current}`,
              pipeline: cleanName,
              slackChannelNotified: slackChannel,
              durationMs: 298,
            },
          };

          queryClient.setQueryData<WebhookEndpoint[]>(
            ["webhook-endpoints", workspaceId],
            (prev = []) => [newEndpoint, ...prev]
          );
        }

        onCreated(created.name);
        setName("");
        setDescription("");
        onOpenChange(false);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create n8n Automation Workflow</DialogTitle>
          <DialogDescription>
            Register a new RAG-enabled n8n pipeline and webhook listener in local
            workspace state.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Workflow Name
            </label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Route Enterprise Trial Requests to SE Team"
              className="h-9 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Trigger Type
              </label>
              <select
                value={triggerType}
                onChange={(e) =>
                  setTriggerType(e.target.value as WorkflowTriggerType)
                }
                aria-label="New workflow trigger type"
                className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
              >
                <option value="Webhook">Webhook</option>
                <option value="Slack Event">Slack Event</option>
                <option value="Cron / Scheduled">Cron / Scheduled</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Target Slack Channel
              </label>
              <select
                value={slackChannel}
                onChange={(e) => setSlackChannel(e.target.value)}
                aria-label="Target Slack channel"
                className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground font-mono"
              >
                <option value="#sales-leads">#sales-leads</option>
                <option value="#customer-support">#customer-support</option>
                <option value="#escalation-alerts">#escalation-alerts</option>
                <option value="#daily-ai-reports">#daily-ai-reports</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Trigger Event Label
            </label>
            <Input
              value={triggerLabel}
              onChange={(e) => setTriggerLabel(e.target.value)}
              placeholder="Webhook: Contact Created (AI Chat)"
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Pipeline Nodes (comma-separated)
            </label>
            <Input
              value={stepsText}
              onChange={(e) => setStepsText(e.target.value)}
              placeholder="Webhook: New Lead, RAG Query: Vector DB, CRM Sync, Slack Notify"
              className="h-9 font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Description
            </label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary of automation purpose and guardrails..."
              className="h-9 text-xs"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={createWorkflowMutation.isPending}
            >
              <Workflow className="h-3.5 w-3.5" />
              <span>
                {createWorkflowMutation.isPending
                  ? "Creating..."
                  : "Create Workflow"}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface WorkflowInspectDrawerProps {
  onToast: (msg: string) => void;
  onRetryExecution: (log: WorkflowExecutionLog) => void;
}

export function WorkflowInspectDrawer({
  onToast,
  onRetryExecution,
}: WorkflowInspectDrawerProps) {
  const { data: workflows } = useWorkflows();
  const selectedId = useUiStore((s) => s.selectedWorkflowId);
  const mode = useUiStore((s) => s.selectedWorkflowDrawerMode);
  const closeDrawer = useUiStore((s) => s.closeWorkflowDrawer);

  const workflow = React.useMemo(
    () => workflows.find((w) => w.id === selectedId) ?? null,
    [workflows, selectedId]
  );

  React.useEffect(() => {
    if (!workflow || mode === "none") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [workflow, mode, closeDrawer]);

  if (!workflow || mode === "none") return null;

  return (
    <WorkflowInspectDrawerBody
      key={`${workflow.id}-${mode}`}
      workflow={workflow}
      initialMode={mode}
      onClose={closeDrawer}
      onToast={onToast}
      onRetryExecution={onRetryExecution}
    />
  );
}

function WorkflowInspectDrawerBody({
  workflow,
  initialMode,
  onClose,
  onToast,
  onRetryExecution,
}: {
  workflow: WorkflowItem;
  initialMode: "edit" | "runs";
  onClose: () => void;
  onToast: (msg: string) => void;
  onRetryExecution: (log: WorkflowExecutionLog) => void;
}) {
  const updateWorkflowConfigMutation = useUpdateWorkflowConfigMutation();
  const { data: executions } = useWorkflowExecutions();
  const openDrawer = useUiStore((s) => s.openWorkflowDrawer);
  const setSelectedExecutionLogId = useUiStore(
    (s) => s.setSelectedExecutionLogId
  );

  const [editName, setEditName] = React.useState(workflow.name);
  const [editTrigger, setEditTrigger] = React.useState(workflow.trigger);
  const [editWebhookUrl, setEditWebhookUrl] = React.useState(
    workflow.webhookUrl
  );
  const [jsonText, setJsonText] = React.useState(() =>
    JSON.stringify(workflow.n8nJsonConfig, null, 2)
  );
  const [jsonError, setJsonError] = React.useState<string | null>(null);
  const [copiedJson, setCopiedJson] = React.useState(false);

  const workflowRuns = React.useMemo(
    () => executions.filter((e) => e.workflowId === workflow.id),
    [executions, workflow.id]
  );

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    let parsedJson = workflow.n8nJsonConfig;
    try {
      parsedJson = JSON.parse(jsonText) as Record<string, unknown>;
      setJsonError(null);
    } catch {
      setJsonError("Invalid JSON syntax. Please check braces and quotes.");
      return;
    }

    const updatedWorkflow: WorkflowItem = {
      ...workflow,
      name: editName.trim() || workflow.name,
      trigger: editTrigger.trim() || workflow.trigger,
      webhookUrl: editWebhookUrl.trim() || workflow.webhookUrl,
      n8nJsonConfig: parsedJson,
    };

    updateWorkflowConfigMutation.mutate(updatedWorkflow, {
      onSuccess: () => {
        onToast(`Saved n8n config for ${updatedWorkflow.name}`);
        onClose();
      },
    });
  };

  const handleCopyJson = () => {
    navigator.clipboard?.writeText(jsonText).catch(() => {});
    setCopiedJson(true);
    window.setTimeout(() => setCopiedJson(false), 1600);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-label={`${workflow.name} n8n inspector`}
        className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-border bg-card text-card-foreground shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-5">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-primary dark:text-[#D18B9F]">
              <Workflow className="h-3.5 w-3.5" />
              <span>
                {initialMode === "edit"
                  ? "n8n Pipeline Blueprint Editor"
                  : "Workflow Execution History"}
              </span>
            </div>
            <h2 className="font-display text-base font-semibold text-foreground leading-snug">
              {workflow.name}
            </h2>
            <p className="font-mono text-[11px] text-muted-foreground truncate">
              {workflow.webhookUrl}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            aria-label="Close workflow drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/25 px-6 py-2.5">
          <div className="flex items-center gap-1 rounded-md border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => openDrawer(workflow.id, "edit")}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                initialMode === "edit"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              n8n Config & JSON
            </button>
            <button
              type="button"
              onClick={() => openDrawer(workflow.id, "runs")}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                initialMode === "runs"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Runs ({workflowRuns.length})
            </button>
          </div>

          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            Avg {workflow.avgDurationMs} ms · {workflow.successRatePct}% ok
          </span>
        </div>

        {initialMode === "edit" ? (
          <form
            onSubmit={handleSaveConfig}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Workflow Title
                </label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Trigger Condition
                </label>
                <Input
                  value={editTrigger}
                  onChange={(e) => setEditTrigger(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Webhook Endpoint URL
                </label>
                <Input
                  value={editWebhookUrl}
                  onChange={(e) => setEditWebhookUrl(e.target.value)}
                  className="h-9 font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                    <Code2 className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
                    <span>n8n Workflow JSON Definition</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {copiedJson ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600" />
                        <span>Copied JSON</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy JSON</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  rows={12}
                  spellCheck={false}
                  className="w-full rounded-md border border-border bg-background p-3 font-mono text-[11px] leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                {jsonError && (
                  <p className="text-xs text-destructive">{jsonError}</p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={updateWorkflowConfigMutation.isPending}
              >
                {updateWorkflowConfigMutation.isPending
                  ? "Saving..."
                  : "Save Blueprint"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3">
            {workflowRuns.length > 0 ? (
              workflowRuns.map((run) => (
                <div
                  key={run.id}
                  className="rounded-lg border border-border bg-background p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground">
                        {run.id}
                      </span>
                      <ExecutionStatusBadge status={run.status} />
                    </div>
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {run.durationMs} ms · {run.timestamp}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {run.triggerSource}
                  </p>

                  {run.errorMessage && (
                    <p className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                      {run.errorMessage}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setSelectedExecutionLogId(run.id)}
                    >
                      Inspect Payload
                    </Button>
                    {run.status !== "Success" && (
                      <Button
                        type="button"
                        size="sm"
                        className="h-7 px-2.5 text-xs"
                        onClick={() => onRetryExecution(run)}
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Retry Run</span>
                      </Button>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-lg border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                No recorded executions for this workflow yet. Use Test Webhook to
                simulate a run.
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

export function ExecutionPayloadModal({
  onRetryExecution,
}: {
  onRetryExecution: (log: WorkflowExecutionLog) => void;
}) {
  const { data: executions } = useWorkflowExecutions();
  const logId = useUiStore((s) => s.selectedExecutionLogId);
  const setLogId = useUiStore((s) => s.setSelectedExecutionLogId);

  const log = React.useMemo(
    () => executions.find((e) => e.id === logId) ?? null,
    [executions, logId]
  );

  return (
    <Dialog open={!!log} onOpenChange={(open) => !open && setLogId(null)}>
      <DialogContent className="max-w-xl">
        {log && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <span className="font-mono">{log.id}</span>
                <ExecutionStatusBadge status={log.status} />
              </DialogTitle>
              <DialogDescription>
                {log.workflowName} · {log.triggerSource} ·{" "}
                <span className="font-mono tabular-nums">
                  {log.durationMs} ms
                </span>
              </DialogDescription>
            </DialogHeader>

            {log.errorMessage && (
              <div className="rounded-md border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {log.errorMessage}
              </div>
            )}

            <pre className="max-h-80 overflow-auto rounded-md border border-border bg-muted/40 p-3.5 font-mono text-[11px] leading-relaxed text-foreground">
              {JSON.stringify(log.payload, null, 2)}
            </pre>

            <DialogFooter>
              {log.status !== "Success" && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    onRetryExecution(log);
                    setLogId(null);
                  }}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry Execution</span>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLogId(null)}
              >
                Close
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function WebhookTestModal({
  onToast,
}: {
  onToast: (msg: string) => void;
}) {
  const { data: endpoints } = useWebhookEndpoints();
  const endpointId = useUiStore((s) => s.webhookTestEndpointId);
  const setEndpointId = useUiStore((s) => s.setWebhookTestEndpointId);

  const endpoint = React.useMemo(
    () => endpoints.find((e) => e.id === endpointId) ?? null,
    [endpoints, endpointId]
  );

  return (
    <Dialog
      open={!!endpoint}
      onOpenChange={(open) => !open && setEndpointId(null)}
    >
      <DialogContent className="max-w-2xl">
        {endpoint && (
          <WebhookTestModalBody
            key={endpoint.id}
            endpoint={endpoint}
            onClose={() => setEndpointId(null)}
            onToast={onToast}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function WebhookTestModalBody({
  endpoint,
  onClose,
  onToast,
}: {
  endpoint: WebhookEndpoint;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();
  const testWebhookMutation = useTestN8nWebhookMutation();
  const [payloadText, setPayloadText] = React.useState(() =>
    JSON.stringify(endpoint.samplePayload, null, 2)
  );
  const [responseJson, setResponseJson] = React.useState<string | null>(null);
  const [responseIsError, setResponseIsError] = React.useState(false);
  const [parseError, setParseError] = React.useState<string | null>(null);

  const handleSendTest = () => {
    let parsedInput: Record<string, unknown>;
    try {
      parsedInput = JSON.parse(payloadText) as Record<string, unknown>;
      setParseError(null);
    } catch {
      setParseError("Invalid JSON request body. Fix syntax before sending.");
      return;
    }

    testWebhookMutation.mutate(
      {
        workflowId: endpoint.workflowId,
        endpointName: endpoint.name,
        webhookUrl: endpoint.url,
        triggerSource: `Webhook Test · ${endpoint.name}`,
        payload: parsedInput,
      },
      {
        onSuccess: (res) => {
          setResponseIsError(false);
          setResponseJson(
            JSON.stringify(
              {
                status: res.http_status ?? 200,
                mode: res.mode ?? "simulation",
                signed: res.signed ?? false,
                targetUrl: res.target_url ?? undefined,
                durationMs: res.duration_ms ?? 120,
                logId: res.log_id ?? undefined,
                warning: res.warning ?? undefined,
                response: res.response_payload ?? {},
              },
              null,
              2
            )
          );

          queryClient.setQueryData<WebhookEndpoint[]>(
            ["webhook-endpoints", workspaceId],
            (prev = []) =>
              prev.map((wh) =>
                wh.id === endpoint.id
                  ? {
                      ...wh,
                      requests24h: wh.requests24h + 1,
                      lastCalledAt: "Just now",
                    }
                  : wh
              )
          );

          onToast(
            `${res.mode === "live_n8n" ? "Live n8n" : "Simulation"} ${
              res.http_status ?? 200
            } OK on ${endpoint.name} (${res.duration_ms ?? 120}ms)`
          );
        },
        onError: (err) => {
          setResponseIsError(true);
          setResponseJson(
            JSON.stringify(
              {
                ok: false,
                error:
                  err instanceof Error ? err.message : "Webhook test failed.",
              },
              null,
              2
            )
          );
        },
      }
    );
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Test Webhook Endpoint</DialogTitle>
        <DialogDescription className="font-mono text-xs break-all">
          POST {endpoint.url || "<N8N_BASE_URL>/webhook/kestrel-test"} ·{" "}
          {endpoint.authHeaderStatus}
        </DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground">
            Sample Request JSON Body
          </label>
          <textarea
            value={payloadText}
            onChange={(e) => setPayloadText(e.target.value)}
            rows={11}
            spellCheck={false}
            className="w-full rounded-md border border-border bg-background p-3 font-mono text-[11px] leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {parseError && (
            <p className="text-xs text-destructive">{parseError}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground">
            n8n Gateway Response
          </label>
          {responseJson ? (
            <pre
              className={`h-[234px] overflow-auto rounded-md border p-3 font-mono text-[11px] leading-relaxed ${
                responseIsError
                  ? "border-destructive/35 bg-destructive/10 text-destructive"
                  : "border-emerald-500/30 bg-emerald-500/5 text-foreground"
              }`}
            >
              {responseJson}
            </pre>
          ) : (
            <div className="flex h-[234px] flex-col items-center justify-center rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground space-y-2">
              <Play className="h-5 w-5 text-primary dark:text-[#D18B9F]" />
              <p>
                Click <strong>Send Test POST</strong> to dispatch{" "}
                {endpoint.workflowName} through{" "}
                <span className="font-mono">/api/n8n/test-webhook</span> and
                log the run.
              </p>
            </div>
          )}
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          Close
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={handleSendTest}
          disabled={testWebhookMutation.isPending}
        >
          <Send className="h-3.5 w-3.5" />
          <span>
            {testWebhookMutation.isPending
              ? "Dispatching..."
              : "Send Test POST"}
          </span>
        </Button>
      </DialogFooter>
    </>
  );
}

export function ExecutionStatusBadge({
  status,
}: {
  status: WorkflowExecutionLog["status"];
}) {
  if (status === "Success") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="h-3 w-3" />
        <span>Success</span>
      </span>
    );
  }
  if (status === "Warning") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
        <AlertTriangle className="h-3 w-3" />
        <span>Warning</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-destructive/35 bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive whitespace-nowrap">
      <XCircle className="h-3 w-3" />
      <span>Failed</span>
    </span>
  );
}
