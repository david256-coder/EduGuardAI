import { storage } from "./storage";

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
const FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL || "noreply@eduguard-ai.com";
const FROM_NAME = "EduGuard AI";

export function isEmailConfigured(): boolean {
  return !!SENDGRID_API_KEY;
}

interface EmailPayload {
  to: string;
  toName?: string;
  subject: string;
  htmlContent: string;
}

async function sendEmail(payload: EmailPayload): Promise<boolean> {
  if (!SENDGRID_API_KEY) {
    console.log("[EMAIL] SendGrid not configured, skipping email:", payload.subject);
    return false;
  }

  try {
    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${SENDGRID_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [{
          to: [{ email: payload.to, name: payload.toName || payload.to }],
        }],
        from: { email: FROM_EMAIL, name: FROM_NAME },
        subject: payload.subject,
        content: [{
          type: "text/html",
          value: payload.htmlContent,
        }],
      }),
    });

    if (response.ok || response.status === 202) {
      console.log(`[EMAIL] Sent to ${payload.to}: ${payload.subject}`);
      return true;
    } else {
      const errorText = await response.text();
      console.error(`[EMAIL] Failed (${response.status}):`, errorText);
      return false;
    }
  } catch (err) {
    console.error("[EMAIL] Send error:", err);
    return false;
  }
}

function retroEmailTemplate(title: string, body: string): string {
  return `
    <div style="background-color: #0a0a0a; padding: 32px; font-family: 'Courier New', monospace;">
      <div style="max-width: 600px; margin: 0 auto; border: 1px solid #1a3a1a; border-radius: 4px; overflow: hidden;">
        <div style="background-color: #0d1f0d; padding: 16px 24px; border-bottom: 1px solid #1a3a1a;">
          <h1 style="color: #22c55e; font-size: 18px; margin: 0; letter-spacing: 2px;">EduGuard AI</h1>
          <p style="color: #4a7a4a; font-size: 10px; margin: 4px 0 0; letter-spacing: 3px; text-transform: uppercase;">AI Governance Platform</p>
        </div>
        <div style="padding: 24px; background-color: #111111;">
          <h2 style="color: #22c55e; font-size: 16px; margin: 0 0 16px; font-weight: normal;">[${title}]</h2>
          <div style="color: #a0a0a0; font-size: 13px; line-height: 1.6;">
            ${body}
          </div>
        </div>
        <div style="padding: 12px 24px; background-color: #0d1f0d; border-top: 1px solid #1a3a1a;">
          <p style="color: #4a7a4a; font-size: 10px; margin: 0; text-align: center; letter-spacing: 1px;">
            Automated notification from EduGuard AI // Do not reply
          </p>
        </div>
      </div>
    </div>
  `;
}

export async function sendSubmissionFlaggedEmail(data: {
  studentName: string;
  assignmentTitle: string;
  aiScore: number;
  severityLevel: string;
  submissionId: number;
  department?: string;
}) {
  const configs = await storage.getActiveEmailConfigsByEvent("submission_flagged");
  if (configs.length === 0) return;

  const subject = `[FLAGGED] Submission requires review - ${data.studentName}`;
  const body = `
    <p style="color: #ef4444; font-weight: bold;">A submission has been flagged for review.</p>
    <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
      <tr><td style="color: #666; padding: 4px 8px;">Student:</td><td style="color: #e0e0e0; padding: 4px 8px;">${data.studentName}</td></tr>
      <tr><td style="color: #666; padding: 4px 8px;">Assignment:</td><td style="color: #e0e0e0; padding: 4px 8px;">${data.assignmentTitle}</td></tr>
      <tr><td style="color: #666; padding: 4px 8px;">AI Score:</td><td style="color: #ef4444; padding: 4px 8px; font-weight: bold;">${data.aiScore}%</td></tr>
      <tr><td style="color: #666; padding: 4px 8px;">Severity:</td><td style="color: #ef4444; padding: 4px 8px; text-transform: uppercase;">${data.severityLevel}</td></tr>
      <tr><td style="color: #666; padding: 4px 8px;">Department:</td><td style="color: #e0e0e0; padding: 4px 8px;">${data.department || "General"}</td></tr>
    </table>
    <p>Please log in to the EduGuard AI platform to review this submission.</p>
  `;

  for (const config of configs) {
    const sent = await sendEmail({
      to: config.recipientEmail,
      toName: config.recipientName || undefined,
      subject,
      htmlContent: retroEmailTemplate("SUBMISSION FLAGGED", body),
    });

    await storage.createAuditLog({
      action: sent ? "email_sent" : "email_failed",
      entityType: "email_notification",
      entityId: data.submissionId,
      details: { event: "submission_flagged", to: config.recipientEmail, sent },
    });
  }
}

export async function sendReviewCompletedEmail(data: {
  studentName: string;
  studentEmail?: string | null;
  assignmentTitle: string;
  reviewDecision: string;
  reviewNotes?: string;
  submissionId: number;
}) {
  const configs = await storage.getActiveEmailConfigsByEvent("review_completed");

  const allRecipients = [...configs.map(c => ({ email: c.recipientEmail, name: c.recipientName }))];
  if (data.studentEmail) {
    allRecipients.push({ email: data.studentEmail, name: data.studentName });
  }

  if (allRecipients.length === 0) return;

  const decisionColor = data.reviewDecision === "cleared" ? "#22c55e" : "#ef4444";
  const subject = `[REVIEW] Decision: ${data.reviewDecision.toUpperCase()} - ${data.assignmentTitle}`;
  const body = `
    <p>A faculty review has been completed.</p>
    <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
      <tr><td style="color: #666; padding: 4px 8px;">Student:</td><td style="color: #e0e0e0; padding: 4px 8px;">${data.studentName}</td></tr>
      <tr><td style="color: #666; padding: 4px 8px;">Assignment:</td><td style="color: #e0e0e0; padding: 4px 8px;">${data.assignmentTitle}</td></tr>
      <tr><td style="color: #666; padding: 4px 8px;">Decision:</td><td style="color: ${decisionColor}; padding: 4px 8px; font-weight: bold; text-transform: uppercase;">${data.reviewDecision}</td></tr>
      ${data.reviewNotes ? `<tr><td style="color: #666; padding: 4px 8px;">Notes:</td><td style="color: #e0e0e0; padding: 4px 8px;">${data.reviewNotes}</td></tr>` : ""}
    </table>
  `;

  for (const recipient of allRecipients) {
    const sent = await sendEmail({
      to: recipient.email,
      toName: recipient.name || undefined,
      subject,
      htmlContent: retroEmailTemplate("REVIEW COMPLETED", body),
    });

    await storage.createAuditLog({
      action: sent ? "email_sent" : "email_failed",
      entityType: "email_notification",
      entityId: data.submissionId,
      details: { event: "review_completed", to: recipient.email, sent },
    });
  }
}

export async function sendHighSeverityEmail(data: {
  studentName: string;
  assignmentTitle: string;
  aiScore: number;
  severityLevel: string;
  submissionId: number;
  department?: string;
}) {
  const configs = await storage.getActiveEmailConfigsByEvent("high_severity_detected");
  if (configs.length === 0) return;

  const subject = `[ALERT] High Severity AI Detection - ${data.studentName}`;
  const body = `
    <p style="color: #ef4444; font-weight: bold;">High severity AI content detected.</p>
    <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
      <tr><td style="color: #666; padding: 4px 8px;">Student:</td><td style="color: #e0e0e0; padding: 4px 8px;">${data.studentName}</td></tr>
      <tr><td style="color: #666; padding: 4px 8px;">Assignment:</td><td style="color: #e0e0e0; padding: 4px 8px;">${data.assignmentTitle}</td></tr>
      <tr><td style="color: #666; padding: 4px 8px;">AI Score:</td><td style="color: #ef4444; padding: 4px 8px; font-weight: bold;">${data.aiScore}%</td></tr>
      <tr><td style="color: #666; padding: 4px 8px;">Severity:</td><td style="color: #ef4444; padding: 4px 8px; text-transform: uppercase;">${data.severityLevel}</td></tr>
      <tr><td style="color: #666; padding: 4px 8px;">Department:</td><td style="color: #e0e0e0; padding: 4px 8px;">${data.department || "General"}</td></tr>
    </table>
    <p>Immediate attention required. Please log in to the EduGuard AI platform.</p>
  `;

  for (const config of configs) {
    const sent = await sendEmail({
      to: config.recipientEmail,
      toName: config.recipientName || undefined,
      subject,
      htmlContent: retroEmailTemplate("HIGH SEVERITY ALERT", body),
    });

    await storage.createAuditLog({
      action: sent ? "email_sent" : "email_failed",
      entityType: "email_notification",
      entityId: data.submissionId,
      details: { event: "high_severity_detected", to: config.recipientEmail, sent },
    });
  }
}
