import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dispatchN8nWebhook, logN8nExecution } from "@/lib/n8n/client";
import { requireWorkspaceAccess } from "../_helpers";

const testWebhookSchema = z.object({
  workspace_id: z.string().trim().min(1),
  workflow_id: z.string().trim().optional(),
  endpoint_name: z.string().trim().max(160).optional(),
  webhook_url: z.string().trim().max(1000).optional(),
  trigger_source: z.string().trim().max(160).optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(req: NextRequest) {
  let rawJson: unknown;
  try {
    rawJson = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = testWebhookSchema.safeParse(rawJson);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Invalid webhook test request.",
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const access = await requireWorkspaceAccess(input.workspace_id, [
    "super_admin",
    "team_admin",
    "ai_engineer",
  ]);
  if (!access.ok) return access.response;

  const testPayload: Record<string, unknown> = input.payload ?? {
    event: "kestrel.webhook.ping",
    endpoint: input.endpoint_name ?? "n8n Gateway",
    timestamp: new Date().toISOString(),
  };

  const dispatch = await dispatchN8nWebhook({
    kind: "test",
    workspaceId: access.workspaceId,
    customUrl: input.webhook_url ?? null,
    payload: testPayload,
    timeoutMs: 10_000,
  });

  if (dispatch.httpStatus === 400 && dispatch.errorMessage) {
    return NextResponse.json(
      { ok: false, error: dispatch.errorMessage },
      { status: 400 }
    );
  }

  const execStatus = dispatch.errorMessage ? "failed" : "success";
  const responsePayload: Record<string, unknown> = dispatch.responseBody ?? {
    status: dispatch.httpStatus,
    mode: dispatch.mode,
    signed: dispatch.signed,
    verifiedSignature: dispatch.signed
      ? "HMAC-SHA256 Signed"
      : dispatch.mode === "simulation"
      ? "Skipped (Simulation Mode)"
      : "Unsigned (No N8N_WEBHOOK_SECRET)",
    receivedKeys: Object.keys(testPayload),
    durationMs: dispatch.durationMs,
    timestamp: new Date().toISOString(),
  };

  const logged = await logN8nExecution({
    workspaceId: access.workspaceId,
    preferredWorkflowId: input.workflow_id ?? null,
    triggerTypeHint: "webhook",
    nameHint: "test",
    status: execStatus,
    triggerSource:
      input.trigger_source ??
      `Webhook Test · ${input.endpoint_name ?? "n8n Gateway"}`,
    durationMs: dispatch.durationMs,
    requestPayload: testPayload,
    responsePayload,
    errorMessage: dispatch.errorMessage,
  });

  const logWarning =
    logged.logId === null
      ? "No row was written to n8n_execution_logs (create at least one workflow in /automation/workflows and ensure SUPABASE_SERVICE_ROLE_KEY is configured)."
      : null;

  return NextResponse.json(
    {
      ok: !dispatch.errorMessage,
      mode: dispatch.mode,
      signed: dispatch.signed,
      http_status: dispatch.httpStatus,
      duration_ms: dispatch.durationMs,
      target_url: dispatch.targetUrl,
      response_payload: responsePayload,
      log_id: logged.logId,
      workflow_id: logged.workflowId,
      error: dispatch.errorMessage,
      error_message: dispatch.errorMessage,
      warning: logWarning,
    },
    { status: dispatch.errorMessage ? 502 : 200 }
  );
}
