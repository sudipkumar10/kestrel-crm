"use client";

import * as React from "react";
import { KeyRound } from "lucide-react";
import { useCreateApiKeyMutation } from "@/hooks/use-crm-mutations";
import { useUiStore } from "@/stores/ui-store";
import type { WorkspaceApiKey } from "@/types/crm";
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

const KEY_SCOPES: WorkspaceApiKey["scope"][] = [
  "Read / Write",
  "Read Only",
  "Webhook Ingestion",
];

export function GenerateApiKeyModal({
  onCreated,
}: {
  onCreated: (created: WorkspaceApiKey) => void;
}) {
  const open = useUiStore((s) => s.apiKeyModalOpen);
  const setOpen = useUiStore((s) => s.setApiKeyModalOpen);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        {open && (
          <GenerateApiKeyBody
            onClose={() => setOpen(false)}
            onCreated={onCreated}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function GenerateApiKeyBody({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (created: WorkspaceApiKey) => void;
}) {
  const createApiKeyMutation = useCreateApiKeyMutation();
  const [name, setName] = React.useState("");
  const [scope, setScope] = React.useState<WorkspaceApiKey["scope"]>(
    "Read / Write"
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    createApiKeyMutation.mutate(
      { name: cleanName, scope },
      {
        onSuccess: (created) => {
          onCreated(created);
          onClose();
        },
      }
    );
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-primary dark:text-[#D18B9F]" />
          <span>Generate New API Key</span>
        </DialogTitle>
        <DialogDescription>
          Create a scoped workspace token for n8n pipelines, ingestion hooks,
          or BI exports.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleCreate} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground">
            Token Label
          </label>
          <Input
            required
            disabled={createApiKeyMutation.isPending}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Production Slack Router"
            className="h-9 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-foreground">
            Permission Scope
          </label>
          <select
            value={scope}
            disabled={createApiKeyMutation.isPending}
            onChange={(e) =>
              setScope(e.target.value as WorkspaceApiKey["scope"])
            }
            aria-label="API key permission scope"
            className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
          >
            {KEY_SCOPES.map((sc) => (
              <option key={sc} value={sc}>
                {sc}
              </option>
            ))}
          </select>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={createApiKeyMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={createApiKeyMutation.isPending}
          >
            {createApiKeyMutation.isPending ? "Generating..." : "Generate Key"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
