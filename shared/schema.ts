import { sql } from "drizzle-orm";
import { pgTable, text, varchar, serial, integer, timestamp, boolean, jsonb, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

export * from "./models/auth";
export * from "./models/chat";

export const submissions = pgTable("submissions", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  studentName: text("student_name").notNull(),
  studentEmail: text("student_email"),
  courseName: text("course_name").notNull(),
  assignmentTitle: text("assignment_title").notNull(),
  content: text("content").notNull(),
  department: text("department").default("General"),
  language: text("language").default("english"),
  fileName: text("file_name"),
  fileType: text("file_type"),
  fileSize: integer("file_size"),
  aiScore: real("ai_score"),
  confidenceLow: real("confidence_low"),
  confidenceHigh: real("confidence_high"),
  status: text("status").default("pending").notNull(),
  severityLevel: text("severity_level"),
  flaggedSections: jsonb("flagged_sections"),
  analysisReport: jsonb("analysis_report"),
  reviewedBy: varchar("reviewed_by"),
  reviewNotes: text("review_notes"),
  reviewDecision: text("review_decision"),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const policies = pgTable("policies", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  department: text("department").default("All"),
  allowedUseCase: text("allowed_use_case").notNull(),
  maxAiScore: real("max_ai_score").default(30),
  severityThresholds: jsonb("severity_thresholds"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id"),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),
  details: jsonb("details"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const webhookConfigs = pgTable("webhook_configs", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  name: text("name").notNull(),
  webhookUrl: text("webhook_url").notNull(),
  triggerEvent: text("trigger_event").notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const emailNotificationConfigs = pgTable("email_notification_configs", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  eventType: text("event_type").notNull(),
  recipientEmail: text("recipient_email").notNull(),
  recipientName: text("recipient_name"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const submissionsRelations = relations(submissions, ({ }) => ({}));
export const policiesRelations = relations(policies, ({ }) => ({}));
export const auditLogsRelations = relations(auditLogs, ({ }) => ({}));

export const insertSubmissionSchema = createInsertSchema(submissions).omit({
  id: true,
  fileName: true,
  fileType: true,
  fileSize: true,
  aiScore: true,
  confidenceLow: true,
  confidenceHigh: true,
  status: true,
  severityLevel: true,
  flaggedSections: true,
  analysisReport: true,
  reviewedBy: true,
  reviewNotes: true,
  reviewDecision: true,
  reviewedAt: true,
  createdAt: true,
});

export const insertPolicySchema = createInsertSchema(policies).omit({
  id: true,
  isActive: true,
  createdAt: true,
});

export const insertWebhookConfigSchema = createInsertSchema(webhookConfigs).omit({
  id: true,
  isActive: true,
  createdAt: true,
});

export const insertEmailNotificationConfigSchema = createInsertSchema(emailNotificationConfigs).omit({
  id: true,
  isActive: true,
  createdAt: true,
});

export type Submission = typeof submissions.$inferSelect;
export type InsertSubmission = z.infer<typeof insertSubmissionSchema>;
export type Policy = typeof policies.$inferSelect;
export type InsertPolicy = z.infer<typeof insertPolicySchema>;
export type AuditLog = typeof auditLogs.$inferSelect;
export type WebhookConfig = typeof webhookConfigs.$inferSelect;
export type InsertWebhookConfig = z.infer<typeof insertWebhookConfigSchema>;
export type EmailNotificationConfig = typeof emailNotificationConfigs.$inferSelect;
export type InsertEmailNotificationConfig = z.infer<typeof insertEmailNotificationConfigSchema>;
