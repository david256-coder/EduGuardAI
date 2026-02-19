import { storage } from "./storage";

export async function triggerWebhooks(event: string, payload: any) {
  try {
    const webhooks = await storage.getActiveWebhooksByEvent(event);

    for (const webhook of webhooks) {
      try {
        const response = await fetch(webhook.webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event,
            timestamp: new Date().toISOString(),
            source: "EduGuard AI",
            data: payload,
          }),
        });

        await storage.createAuditLog({
          action: "webhook_triggered",
          entityType: "webhook",
          entityId: webhook.id,
          details: { event, status: response.status, webhookName: webhook.name },
        });
      } catch (err) {
        await storage.createAuditLog({
          action: "webhook_failed",
          entityType: "webhook",
          entityId: webhook.id,
          details: { event, error: String(err), webhookName: webhook.name },
        });
      }
    }
  } catch (err) {
    console.error("Error triggering webhooks:", err);
  }
}

export async function testWebhook(webhookId: number) {
  const webhook = await storage.getWebhook(webhookId);
  if (!webhook) throw new Error("Webhook not found");

  const response = await fetch(webhook.webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event: "test",
      timestamp: new Date().toISOString(),
      source: "EduGuard AI",
      data: {
        message: "This is a test webhook from EduGuard AI",
        webhookId: webhook.id,
        webhookName: webhook.name,
      },
    }),
  });

  return { status: response.status, ok: response.ok };
}
