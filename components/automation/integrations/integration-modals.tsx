"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Check,
  KeyRound,
  RefreshCw,
  Settings2,
  ShieldCheck,
  X,
} from "lucide-react";
import { useIntegrations } from "@/hooks/use-crm-data";
import {
  useActiveWorkspaceKey,
  useSaveSlackRoutingMutation,
} from "@/hooks/use-crm-mutations";
import { useUiStore } from "@/stores/ui-store";
import type { IntegrationItem, SlackChannelMapping } from "@/types/crm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type IntegrationsQueryData = {
  slackMappings: SlackChannelMapping[];
  integrations: IntegrationItem[];
};

export function SlackMappingModal({
  onToast,
}: {
  onToast: (msg: string) => void;
}) {
  const { data } = useIntegrations();
  const editingId = useUiStore((s) => s.editingSlackMappingId);
  const setEditingId = useUiStore((s) => s.setEditingSlackMappingId);

  const isNew = editingId === "__new__";
  const existing = React.useMemo(
    () =>
      editingId && !isNew
        ? data.slackMappings.find((m) => m.id === editingId) ?? null
        : null,
    [data.slackMappings, editingId, isNew]
  );

  const open = isNew || !!existing;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && setEditingId(null)}>
      <DialogContent className="max-w-lg">
        {open && (
          <SlackMappingModalBody
            key={editingId ?? "closed"}
            existing={existing}
            isNew={isNew}
            onClose={() => setEditingId(null)}
            onToast={onToast}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SlackMappingModalBody({
  existing,
  isNew,
  onClose,
  onToast,
}: {
  existing: SlackChannelMapping | null;
  isNew: boolean;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const saveSlackMutation = useSaveSlackRoutingMutation();
  const idRef = React.useRef(200);

  const [channel, setChannel] = React.useState(
    existing?.slackChannel ?? "#enterprise-deals"
  );
  const [purpose, setPurpose] = React.useState(
    existing?.purpose ?? "Route strategic enterprise inquiries and alerts"
  );
  const [eventType, setEventType] = React.useState(
    existing?.eventType ?? "Lead Score >= 85 or Custom Intent"
  );
  const [routingRule, setRoutingRule] = React.useState(
    existing?.routingRule ??
      "Notify Deal Owner + attach RAG qualification summary"
  );
  const [agentBehavior, setAgentBehavior] = React.useState(
    existing?.agentBehavior ??
      "Pause AI auto-reply on legal keywords; tag AE immediately"
  );
  const [active, setActive] = React.useState(existing?.active ?? true);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const formattedChannel = channel.trim().startsWith("#")
      ? channel.trim()
      : `#${channel.trim()}`;
    if (formattedChannel === "#") return;

    const mapping: SlackChannelMapping = isNew
      ? {
          id: `slk-${(idRef.current += 1)}`,
          slackChannel: formattedChannel,
          purpose: purpose.trim() || "Custom AI routing channel",
          eventType: eventType.trim() || "Custom AI Trigger",
          routingRule: routingRule.trim() || "Forward AI alert with context",
          agentBehavior: agentBehavior.trim() || "Keep AI active",
          messages24h: 0,
          messagesForwarded30d: 0,
          active,
        }
      : {
          ...existing!,
          slackChannel: formattedChannel,
          purpose: purpose.trim() || existing!.purpose,
          eventType: eventType.trim() || existing!.eventType,
          routingRule: routingRule.trim() || existing!.routingRule,
          agentBehavior: agentBehavior.trim() || existing!.agentBehavior,
          active,
        };

    saveSlackMutation.mutate(mapping, {
      onSuccess: () => {
        onToast(
          isNew
            ? `Added Slack channel mapping ${formattedChannel}`
            : `Updated routing rule for ${formattedChannel}`
        );
        onClose();
      },
    });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {isNew
            ? "Add Slack Channel Mapping"
            : `Edit Routing · ${existing?.slackChannel}`}
        </DialogTitle>
        <DialogDescription>
          Configure AI trigger conditions, Slack Block Kit output, and handoff
          agent behavior.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Slack Channel
            </label>
            <Input
              required
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              placeholder="#sales-leads"
              className="h-9 font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              AI Trigger Event
            </label>
            <Input
              required
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              placeholder="Lead Score >= 85"
              className="h-9 text-xs"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground">
            Intended Purpose
          </label>
          <Input
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            className="h-9 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground">
            Action / Slack Output
          </label>
          <Input
            value={routingRule}
            onChange={(e) => setRoutingRule(e.target.value)}
            className="h-9 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground">
            AI Agent Handoff Behavior
          </label>
          <Input
            value={agentBehavior}
            onChange={(e) => setAgentBehavior(e.target.value)}
            className="h-9 text-xs"
          />
        </div>

        <div className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-2.5">
          <span className="text-xs font-medium text-foreground">
            Rule Active
          </span>
          <Switch
            checked={active}
            onCheckedChange={setActive}
            aria-label="Toggle routing rule active"
          />
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={saveSlackMutation.isPending}
          >
            {saveSlackMutation.isPending
              ? "Saving..."
              : isNew
              ? "Add Channel Mapping"
              : "Save Routing Rule"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

export function IntegrationConfigDrawer({
  onToast,
}: {
  onToast: (msg: string) => void;
}) {
  const { data } = useIntegrations();
  const configId = useUiStore((s) => s.configuringIntegrationId);
  const setConfigId = useUiStore((s) => s.setConfiguringIntegrationId);

  const item = React.useMemo(
    () => data.integrations.find((i) => i.id === configId) ?? null,
    [data.integrations, configId]
  );

  React.useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfigId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item, setConfigId]);

  if (!item) return null;

  return (
    <IntegrationConfigDrawerBody
      key={item.id}
      item={item}
      onClose={() => setConfigId(null)}
      onToast={onToast}
    />
  );
}

function IntegrationConfigDrawerBody({
  item,
  onClose,
  onToast,
}: {
  item: IntegrationItem;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const { workspaceId } = useActiveWorkspaceKey();
  const keyCounterRef = React.useRef(40);

  const [accountLabel, setAccountLabel] = React.useState(item.accountLabel);
  const [endpointUrl, setEndpointUrl] = React.useState(item.endpointUrl);
  const [apiKeyMasked, setApiKeyMasked] = React.useState(item.apiKeyMasked);
  const [syncMode, setSyncMode] = React.useState(item.syncMode);
  const [connected, setConnected] = React.useState(item.connected);
  const [pingResult, setPingResult] = React.useState<string | null>(null);

  const handleRotateKey = () => {
    keyCounterRef.current += 1;
    const prefix = item.apiKeyMasked.split("_")[0] || "key";
    setApiKeyMasked(`${prefix}_live_••••••••••••r${keyCounterRef.current}`);
    onToast(`Rotated credential preview for ${item.name}`);
  };

  const handleTestPing = () => {
    setPingResult(`200 OK · Handshake verified on ${endpointUrl} (41 ms)`);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    queryClient.setQueryData<IntegrationsQueryData>(
      ["integrations", workspaceId],
      (prev) => ({
        slackMappings: prev?.slackMappings ?? [],
        integrations: (prev?.integrations ?? []).map((it) =>
          it.id === item.id
            ? {
                ...it,
                accountLabel: accountLabel.trim() || it.accountLabel,
                endpointUrl: endpointUrl.trim() || it.endpointUrl,
                apiKeyMasked,
                syncMode: syncMode.trim() || it.syncMode,
                connected,
                lastEventAt: connected ? "Verified just now" : "Paused",
              }
            : it
        ),
      })
    );
    onToast(`Saved ${item.name} integration configuration`);
    onClose();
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
        aria-label={`Configure ${item.name}`}
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border bg-card text-card-foreground shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-5">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-primary dark:text-[#D18B9F]">
              <Settings2 className="h-3.5 w-3.5" />
              <span>{item.category} Configuration</span>
            </div>
            <h2 className="font-display text-base font-semibold text-foreground">
              {item.name}
            </h2>
            <p className="text-xs text-muted-foreground">{item.description}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            aria-label="Close integration drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSave}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            <div className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3.5 py-3">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Integration Status
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {connected
                    ? "Active · Receiving & dispatching live events"
                    : "Paused · Outbound hooks suspended"}
                </p>
              </div>
              <Switch
                checked={connected}
                onCheckedChange={setConnected}
                aria-label={`Toggle ${item.name} connection`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Workspace / Tenant Label
              </label>
              <Input
                value={accountLabel}
                onChange={(e) => setAccountLabel(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Webhook / API Endpoint URL
              </label>
              <Input
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                className="h-9 font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
                  <span>Signing Secret / API Token (Mock)</span>
                </label>
                <button
                  type="button"
                  onClick={handleRotateKey}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-primary dark:text-[#E5B8C4] hover:underline cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Rotate Secret</span>
                </button>
              </div>
              <Input
                value={apiKeyMasked}
                onChange={(e) => setApiKeyMasked(e.target.value)}
                className="h-9 font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Sync & Retry Policy
              </label>
              <Input
                value={syncMode}
                onChange={(e) => setSyncMode(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTestPing}
                className="w-full"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-primary dark:text-[#D18B9F]" />
                <span>Verify Endpoint Handshake</span>
              </Button>
              {pingResult && (
                <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400 font-mono">
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{pingResult}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Save Configuration
            </Button>
          </div>
        </form>
      </aside>
    </div>
  );
}
