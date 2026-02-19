import {
  submissions, policies, auditLogs, webhookConfigs, emailNotificationConfigs,
  type Submission, type InsertSubmission,
  type Policy, type InsertPolicy,
  type AuditLog, type WebhookConfig, type InsertWebhookConfig,
  type EmailNotificationConfig, type InsertEmailNotificationConfig,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";

export interface IStorage {
  getSubmissions(userId?: string): Promise<Submission[]>;
  getSubmissionsByUser(userId: string): Promise<Submission[]>;
  getSubmission(id: number): Promise<Submission | undefined>;
  createSubmission(data: InsertSubmission & { userId: string }): Promise<Submission>;
  updateSubmission(id: number, data: Partial<Submission>): Promise<Submission>;

  getPolicies(userId?: string): Promise<Policy[]>;
  getPolicy(id: number): Promise<Policy | undefined>;
  getActivePolicies(department?: string): Promise<Policy[]>;
  createPolicy(data: InsertPolicy & { userId: string }): Promise<Policy>;
  updatePolicy(id: number, data: Partial<Policy>): Promise<Policy>;
  deletePolicy(id: number): Promise<void>;

  getAuditLogs(): Promise<AuditLog[]>;
  createAuditLog(data: { userId?: string; action: string; entityType: string; entityId?: number; details?: any }): Promise<AuditLog>;

  getWebhooks(userId?: string): Promise<WebhookConfig[]>;
  getWebhook(id: number): Promise<WebhookConfig | undefined>;
  getActiveWebhooksByEvent(event: string): Promise<WebhookConfig[]>;
  createWebhook(data: InsertWebhookConfig & { userId: string }): Promise<WebhookConfig>;
  updateWebhook(id: number, data: Partial<WebhookConfig>): Promise<WebhookConfig>;
  deleteWebhook(id: number): Promise<void>;

  getEmailConfigs(): Promise<EmailNotificationConfig[]>;
  getActiveEmailConfigsByEvent(event: string): Promise<EmailNotificationConfig[]>;
  createEmailConfig(data: InsertEmailNotificationConfig & { userId: string }): Promise<EmailNotificationConfig>;
  updateEmailConfig(id: number, data: Partial<EmailNotificationConfig>): Promise<EmailNotificationConfig>;
  deleteEmailConfig(id: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getSubmissions(): Promise<Submission[]> {
    return db.select().from(submissions).orderBy(desc(submissions.createdAt));
  }

  async getSubmissionsByUser(userId: string): Promise<Submission[]> {
    return db.select().from(submissions).where(eq(submissions.userId, userId)).orderBy(desc(submissions.createdAt));
  }

  async getSubmission(id: number): Promise<Submission | undefined> {
    const [sub] = await db.select().from(submissions).where(eq(submissions.id, id));
    return sub;
  }

  async createSubmission(data: InsertSubmission & { userId: string }): Promise<Submission> {
    const [sub] = await db.insert(submissions).values(data).returning();
    return sub;
  }

  async updateSubmission(id: number, data: Partial<Submission>): Promise<Submission> {
    const [sub] = await db.update(submissions).set(data).where(eq(submissions.id, id)).returning();
    return sub;
  }

  async getPolicies(): Promise<Policy[]> {
    return db.select().from(policies).orderBy(desc(policies.createdAt));
  }

  async getPolicy(id: number): Promise<Policy | undefined> {
    const [policy] = await db.select().from(policies).where(eq(policies.id, id));
    return policy;
  }

  async getActivePolicies(department?: string): Promise<Policy[]> {
    const allPolicies = await db.select().from(policies).where(eq(policies.isActive, true));
    if (department) {
      return allPolicies.filter(p => p.department === "All" || p.department === department);
    }
    return allPolicies;
  }

  async createPolicy(data: InsertPolicy & { userId: string }): Promise<Policy> {
    const [policy] = await db.insert(policies).values(data).returning();
    return policy;
  }

  async updatePolicy(id: number, data: Partial<Policy>): Promise<Policy> {
    const [policy] = await db.update(policies).set(data).where(eq(policies.id, id)).returning();
    return policy;
  }

  async deletePolicy(id: number): Promise<void> {
    await db.delete(policies).where(eq(policies.id, id));
  }

  async getAuditLogs(): Promise<AuditLog[]> {
    return db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(50);
  }

  async createAuditLog(data: { userId?: string; action: string; entityType: string; entityId?: number; details?: any }): Promise<AuditLog> {
    const [log] = await db.insert(auditLogs).values(data).returning();
    return log;
  }

  async getWebhooks(): Promise<WebhookConfig[]> {
    return db.select().from(webhookConfigs).orderBy(desc(webhookConfigs.createdAt));
  }

  async getWebhook(id: number): Promise<WebhookConfig | undefined> {
    const [wh] = await db.select().from(webhookConfigs).where(eq(webhookConfigs.id, id));
    return wh;
  }

  async getActiveWebhooksByEvent(event: string): Promise<WebhookConfig[]> {
    return db.select().from(webhookConfigs)
      .where(and(eq(webhookConfigs.triggerEvent, event), eq(webhookConfigs.isActive, true)));
  }

  async createWebhook(data: InsertWebhookConfig & { userId: string }): Promise<WebhookConfig> {
    const [wh] = await db.insert(webhookConfigs).values(data).returning();
    return wh;
  }

  async updateWebhook(id: number, data: Partial<WebhookConfig>): Promise<WebhookConfig> {
    const [wh] = await db.update(webhookConfigs).set(data).where(eq(webhookConfigs.id, id)).returning();
    return wh;
  }

  async deleteWebhook(id: number): Promise<void> {
    await db.delete(webhookConfigs).where(eq(webhookConfigs.id, id));
  }

  async getEmailConfigs(): Promise<EmailNotificationConfig[]> {
    return db.select().from(emailNotificationConfigs).orderBy(desc(emailNotificationConfigs.createdAt));
  }

  async getActiveEmailConfigsByEvent(event: string): Promise<EmailNotificationConfig[]> {
    return db.select().from(emailNotificationConfigs)
      .where(and(eq(emailNotificationConfigs.eventType, event), eq(emailNotificationConfigs.isActive, true)));
  }

  async createEmailConfig(data: InsertEmailNotificationConfig & { userId: string }): Promise<EmailNotificationConfig> {
    const [config] = await db.insert(emailNotificationConfigs).values(data).returning();
    return config;
  }

  async updateEmailConfig(id: number, data: Partial<EmailNotificationConfig>): Promise<EmailNotificationConfig> {
    const [config] = await db.update(emailNotificationConfigs).set(data).where(eq(emailNotificationConfigs.id, id)).returning();
    return config;
  }

  async deleteEmailConfig(id: number): Promise<void> {
    await db.delete(emailNotificationConfigs).where(eq(emailNotificationConfigs.id, id));
  }
}

export const storage = new DatabaseStorage();
