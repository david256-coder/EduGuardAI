import type { Express, RequestHandler } from "express";
import { type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { setupAuth, isAuthenticated, registerAuthRoutes, authStorage } from "./replit_integrations/auth";
import { insertSubmissionSchema, insertPolicySchema, insertWebhookConfigSchema, insertEmailNotificationConfigSchema } from "@shared/schema";
import { analyzeSubmission } from "./ai-detection";
import { triggerWebhooks, testWebhook } from "./webhook-service";
import { parseDocument, validateFile } from "./file-parser";
import { sendSubmissionFlaggedEmail, sendReviewCompletedEmail, sendHighSeverityEmail, isEmailConfigured } from "./email-service";
import { seedDatabase } from "./seed";
import { z } from "zod";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

function requireRole(...roles: string[]): RequestHandler {
  return async (req: any, res, next) => {
    const userId = req.user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await authStorage.getUser(userId);
    if (!user || !roles.includes(user.role)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    req.dbUser = user;
    next();
  };
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await setupAuth(app);
  registerAuthRoutes(app);

  // Seed database on startup
  try {
    await seedDatabase();
  } catch (err) {
    console.error("Seed error:", err);
  }

  // =====================
  // USER MANAGEMENT (Admin only)
  // =====================

  app.get("/api/users", isAuthenticated, requireRole("admin"), async (_req, res) => {
    try {
      const users = await authStorage.getUsers();
      res.json(users);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.patch("/api/users/:id/role", isAuthenticated, requireRole("admin"), async (req: any, res) => {
    try {
      const { role } = req.body;
      if (!["admin", "faculty", "student"].includes(role)) {
        return res.status(400).json({ message: "Invalid role. Must be admin, faculty, or student." });
      }
      const userId = req.params.id as string;
      const updated = await authStorage.updateUserRole(userId, role);

      await storage.createAuditLog({
        userId: req.user.claims.sub,
        action: "role_changed",
        entityType: "user",
        details: { targetUserId: userId, newRole: role },
      });

      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: "Failed to update user role" });
    }
  });

  // =====================
  // SUBMISSIONS
  // =====================

  app.get("/api/submissions", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await authStorage.getUser(userId);
      if (user?.role === "student") {
        const allSubmissions = await storage.getSubmissions();
        const mySubmissions = allSubmissions.filter(s => s.userId === userId);
        return res.json(mySubmissions);
      }
      const submissions = await storage.getSubmissions();
      res.json(submissions);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch submissions" });
    }
  });

  app.get("/api/submissions/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await authStorage.getUser(userId);
      const sub = await storage.getSubmission(parseInt(req.params.id));
      if (!sub) return res.status(404).json({ message: "Submission not found" });
      if (user?.role === "student" && sub.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      res.json(sub);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch submission" });
    }
  });

  app.post("/api/submissions", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const parsed = insertSubmissionSchema.parse({ ...req.body, userId });
      const submission = await storage.createSubmission({ ...parsed, userId });

      await storage.createAuditLog({
        userId,
        action: "submission_created",
        entityType: "submission",
        entityId: submission.id,
        details: { title: submission.assignmentTitle, studentName: submission.studentName },
      });

      res.status(201).json(submission);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      console.error("Create submission error:", err);
      res.status(500).json({ message: "Failed to create submission" });
    }
  });

  // Submit with pre-existing analysis results (from self-check)
  app.post("/api/submissions/with-analysis", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { analysisResult, fileName, fileType, fileSize, policyId, ...submissionData } = req.body;
      const parsed = insertSubmissionSchema.parse({ ...submissionData, userId });
      const submission = await storage.createSubmission({ ...parsed, userId });

      if (analysisResult) {
        let autoFlagged = false;
        let violatedPolicyName: string | null = null;
        let policyChecked = false;

        if (policyId) {
          const numericPolicyId = Number(policyId);
          if (!Number.isFinite(numericPolicyId)) {
            return res.status(400).json({ message: "Invalid policy ID" });
          }
          const policy = await storage.getPolicy(numericPolicyId);
          if (policy && policy.isActive && policy.maxAiScore != null) {
            policyChecked = true;
            if (analysisResult.aiScore > policy.maxAiScore) {
              autoFlagged = true;
              violatedPolicyName = policy.name;
            }
          }
        } else {
          const activePolicies = await storage.getActivePolicies(submission.department || undefined);
          if (activePolicies.length > 0) {
            policyChecked = true;
            for (const policy of activePolicies) {
              if (policy.maxAiScore != null && analysisResult.aiScore > policy.maxAiScore) {
                autoFlagged = true;
                violatedPolicyName = policy.name;
                break;
              }
            }
          }
        }

        const status = autoFlagged ? "flagged" : (policyChecked ? "analyzed" : (analysisResult.aiScore > 50 ? "flagged" : "analyzed"));

        await storage.updateSubmission(submission.id, {
          aiScore: analysisResult.aiScore,
          confidenceLow: analysisResult.confidenceLow,
          confidenceHigh: analysisResult.confidenceHigh,
          severityLevel: analysisResult.severityLevel,
          flaggedSections: analysisResult.flaggedSections,
          analysisReport: analysisResult.analysisReport,
          status,
          ...(fileName ? { fileName } : {}),
          ...(fileType ? { fileType } : {}),
          ...(fileSize ? { fileSize } : {}),
        });

        if (autoFlagged) {
          await storage.createAuditLog({
            userId,
            action: "submission_flagged",
            entityType: "submission",
            entityId: submission.id,
            details: {
              score: analysisResult.aiScore,
              status: "flagged",
              severity: analysisResult.severityLevel,
              autoFlagged: true,
              policyViolated: violatedPolicyName,
            },
          });

          await triggerWebhooks("submission_flagged", {
            submissionId: submission.id,
            studentName: submission.studentName,
            assignmentTitle: submission.assignmentTitle,
            aiScore: analysisResult.aiScore,
            severityLevel: analysisResult.severityLevel,
            policyViolated: violatedPolicyName,
          });
        }
      }

      const updatedSubmission = await storage.getSubmission(submission.id);

      await storage.createAuditLog({
        userId,
        action: "submission_created",
        entityType: "submission",
        entityId: submission.id,
        details: { title: submission.assignmentTitle, studentName: submission.studentName, fromSelfCheck: true },
      });

      await triggerWebhooks("submission_created", {
        submissionId: submission.id,
        studentName: submission.studentName,
        assignmentTitle: submission.assignmentTitle,
        aiScore: analysisResult?.aiScore,
      });

      res.status(201).json(updatedSubmission);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      console.error("Create submission with analysis error:", err);
      res.status(500).json({ message: "Failed to create submission" });
    }
  });

  // Upload document and create submission
  app.post("/api/submissions/upload", isAuthenticated, upload.single("file"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const file = req.file;

      if (!file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const validationError = validateFile(file);
      if (validationError) {
        return res.status(400).json({ message: validationError });
      }

      const parsed = await parseDocument(file);

      const metadata = req.body;
      const submissionData = insertSubmissionSchema.parse({
        userId,
        studentName: metadata.studentName,
        studentEmail: metadata.studentEmail || undefined,
        courseName: metadata.courseName,
        assignmentTitle: metadata.assignmentTitle || file.originalname,
        department: metadata.department || "General",
        content: parsed.text,
      });

      const submission = await storage.createSubmission({ ...submissionData, userId });

      await storage.updateSubmission(submission.id, {
        fileName: parsed.fileName,
        fileType: parsed.fileType,
        fileSize: parsed.fileSize,
      });

      await storage.createAuditLog({
        userId,
        action: "submission_uploaded",
        entityType: "submission",
        entityId: submission.id,
        details: { fileName: parsed.fileName, fileType: parsed.fileType, fileSize: parsed.fileSize, contentLength: parsed.text.length },
      });

      const updatedSubmission = await storage.getSubmission(submission.id);
      res.status(201).json(updatedSubmission);
    } catch (err: any) {
      console.error("Upload error:", err);
      res.status(400).json({ message: err.message || "Failed to process uploaded file" });
    }
  });

  // Analyze a submission with AI
  app.post("/api/submissions/:id/analyze", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const id = parseInt(req.params.id);
      const submission = await storage.getSubmission(id);
      if (!submission) return res.status(404).json({ message: "Submission not found" });

      const user = await authStorage.getUser(userId);
      if (user?.role === "student" && submission.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const result = await analyzeSubmission(submission.content);

      // Check policies for auto-flagging
      const activePolicies = await storage.getActivePolicies(submission.department || undefined);
      let autoFlagged = false;
      for (const policy of activePolicies) {
        if (policy.maxAiScore && result.aiScore > policy.maxAiScore) {
          autoFlagged = true;
          break;
        }
      }

      const status = autoFlagged ? "flagged" : "analyzed";

      const updated = await storage.updateSubmission(id, {
        aiScore: result.aiScore,
        confidenceLow: result.confidenceLow,
        confidenceHigh: result.confidenceHigh,
        severityLevel: result.severityLevel,
        flaggedSections: result.flaggedSections,
        analysisReport: result.analysisReport,
        status,
      });

      await storage.createAuditLog({
        userId,
        action: autoFlagged ? "submission_flagged" : "submission_analyzed",
        entityType: "submission",
        entityId: id,
        details: {
          score: result.aiScore,
          severity: result.severityLevel,
          status,
          autoFlagged,
        },
      });

      // Trigger webhooks
      await triggerWebhooks("submission_analyzed", {
        submissionId: id,
        studentName: submission.studentName,
        assignmentTitle: submission.assignmentTitle,
        aiScore: result.aiScore,
        severityLevel: result.severityLevel,
        status,
      });

      if (autoFlagged) {
        await triggerWebhooks("submission_flagged", {
          submissionId: id,
          studentName: submission.studentName,
          assignmentTitle: submission.assignmentTitle,
          aiScore: result.aiScore,
          severityLevel: result.severityLevel,
        });

        sendSubmissionFlaggedEmail({
          studentName: submission.studentName,
          assignmentTitle: submission.assignmentTitle,
          aiScore: result.aiScore,
          severityLevel: result.severityLevel,
          submissionId: id,
          department: submission.department || undefined,
        }).catch(err => console.error("Email error:", err));
      }

      if (result.severityLevel === "high" || result.severityLevel === "critical") {
        await triggerWebhooks("high_severity_detected", {
          submissionId: id,
          studentName: submission.studentName,
          assignmentTitle: submission.assignmentTitle,
          aiScore: result.aiScore,
          severityLevel: result.severityLevel,
        });

        sendHighSeverityEmail({
          studentName: submission.studentName,
          assignmentTitle: submission.assignmentTitle,
          aiScore: result.aiScore,
          severityLevel: result.severityLevel,
          submissionId: id,
          department: submission.department || undefined,
        }).catch(err => console.error("Email error:", err));
      }

      res.json(updated);
    } catch (err) {
      console.error("Analysis error:", err);
      res.status(500).json({ message: "AI analysis failed. Please try again." });
    }
  });

  app.get("/api/portfolio/students", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await authStorage.getUser(userId);
      if (!user || user.role === "student") {
        return res.status(403).json({ message: "Access denied" });
      }
      const allSubmissions = await storage.getSubmissions();
      const studentMap = new Map<string, { userId: string; studentName: string; studentEmail: string | null; submissionCount: number; latestScore: number | null; avgScore: number; latestDate: string | null }>();
      for (const sub of allSubmissions) {
        const existing = studentMap.get(sub.userId);
        if (!existing) {
          studentMap.set(sub.userId, {
            userId: sub.userId,
            studentName: sub.studentName,
            studentEmail: sub.studentEmail,
            submissionCount: 1,
            latestScore: sub.aiScore,
            avgScore: sub.aiScore || 0,
            latestDate: sub.createdAt?.toISOString() || null,
          });
        } else {
          existing.submissionCount++;
          if (sub.aiScore != null) {
            existing.avgScore = (existing.avgScore * (existing.submissionCount - 1) + sub.aiScore) / existing.submissionCount;
          }
        }
      }
      res.json(Array.from(studentMap.values()));
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch student list" });
    }
  });

  app.get("/api/portfolio/:userId", isAuthenticated, async (req: any, res) => {
    try {
      const requesterId = req.user.claims.sub;
      const targetUserId = req.params.userId === "me" ? requesterId : req.params.userId;

      if (targetUserId !== requesterId) {
        const requester = await authStorage.getUser(requesterId);
        if (!requester || requester.role === "student") {
          return res.status(403).json({ message: "Access denied" });
        }
      }

      const userSubmissions = await storage.getSubmissionsByUser(targetUserId);

      const totalSubmissions = userSubmissions.length;
      const scoredSubmissions = userSubmissions.filter(s => s.aiScore != null);
      const avgScore = scoredSubmissions.length > 0
        ? Math.round((scoredSubmissions.reduce((sum, s) => sum + (s.aiScore || 0), 0) / scoredSubmissions.length) * 10) / 10
        : null;

      const chronological = [...userSubmissions].reverse();
      const scoreTrend = chronological
        .filter(s => s.aiScore != null)
        .map(s => ({
          date: s.createdAt?.toISOString() || "",
          score: s.aiScore!,
          title: s.assignmentTitle,
          course: s.courseName,
          severity: s.severityLevel,
        }));

      const severityCounts: Record<string, number> = { low: 0, moderate: 0, high: 0, critical: 0 };
      const statusCounts: Record<string, number> = { analyzed: 0, flagged: 0, cleared: 0, pending: 0 };
      const departmentScores: Record<string, { total: number; count: number }> = {};
      const languageCounts: Record<string, number> = {};

      for (const sub of userSubmissions) {
        if (sub.severityLevel) severityCounts[sub.severityLevel] = (severityCounts[sub.severityLevel] || 0) + 1;
        if (sub.status) statusCounts[sub.status] = (statusCounts[sub.status] || 0) + 1;
        if (sub.department && sub.aiScore != null) {
          if (!departmentScores[sub.department]) departmentScores[sub.department] = { total: 0, count: 0 };
          departmentScores[sub.department].total += sub.aiScore;
          departmentScores[sub.department].count++;
        }
        const lang = (sub as any).language || "english";
        languageCounts[lang] = (languageCounts[lang] || 0) + 1;
      }

      const departmentAverages = Object.entries(departmentScores).map(([dept, data]) => ({
        department: dept,
        avgScore: Math.round((data.total / data.count) * 10) / 10,
        count: data.count,
      }));

      let improvement = null;
      if (scoreTrend.length >= 2) {
        const firstHalf = scoreTrend.slice(0, Math.floor(scoreTrend.length / 2));
        const secondHalf = scoreTrend.slice(Math.floor(scoreTrend.length / 2));
        const firstAvg = firstHalf.reduce((s, t) => s + t.score, 0) / firstHalf.length;
        const secondAvg = secondHalf.reduce((s, t) => s + t.score, 0) / secondHalf.length;
        improvement = Math.round((firstAvg - secondAvg) * 10) / 10;
      }

      const flaggedRate = totalSubmissions > 0
        ? Math.round(((statusCounts.flagged || 0) / totalSubmissions) * 1000) / 10
        : 0;

      res.json({
        submissions: userSubmissions,
        stats: {
          totalSubmissions,
          avgScore,
          improvement,
          flaggedRate,
          severityCounts,
          statusCounts,
          departmentAverages,
          languageCounts,
          scoreTrend,
        },
      });
    } catch (err) {
      console.error("Portfolio error:", err);
      res.status(500).json({ message: "Failed to fetch portfolio" });
    }
  });

  // Inline analysis (no saved submission)
  app.post("/api/detect", isAuthenticated, async (req: any, res) => {
    try {
      const { content, language } = req.body;
      if (!content || typeof content !== "string" || content.trim().length < 50) {
        return res.status(400).json({ message: "Please provide at least 50 characters of text to analyze." });
      }

      const validLanguage = language === "hindi" ? "hindi" : "english";
      const result = await analyzeSubmission(content, validLanguage);

      await storage.createAuditLog({
        userId: req.user.claims.sub,
        action: "inline_detection",
        entityType: "detection",
        details: { score: result.aiScore, severity: result.severityLevel },
      });

      res.json(result);
    } catch (err) {
      console.error("Detection error:", err);
      res.status(500).json({ message: "AI detection failed. Please try again." });
    }
  });

  // Upload file and analyze without creating a submission (self-check)
  app.post("/api/detect/upload", isAuthenticated, upload.single("file"), async (req: any, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const validationError = validateFile(file);
      if (validationError) {
        return res.status(400).json({ message: validationError });
      }

      const parsed = await parseDocument(file);
      if (!parsed.text || parsed.text.trim().length < 50) {
        return res.status(400).json({ message: "Extracted text is too short (min 50 characters)." });
      }

      const language = req.body?.language === "hindi" ? "hindi" : "english";
      const result = await analyzeSubmission(parsed.text, language as any);

      await storage.createAuditLog({
        userId: req.user.claims.sub,
        action: "inline_detection",
        entityType: "detection",
        details: { score: result.aiScore, severity: result.severityLevel, fileName: parsed.fileName },
      });

      res.json({
        ...result,
        extractedText: parsed.text,
        fileName: parsed.fileName,
        fileType: parsed.fileType,
        fileSize: parsed.fileSize,
      });
    } catch (err) {
      console.error("Upload detection error:", err);
      res.status(500).json({ message: "AI detection failed. Please try again." });
    }
  });

  // Faculty review (admin/faculty only)
  app.patch("/api/submissions/:id/review", isAuthenticated, requireRole("admin", "faculty"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const id = parseInt(req.params.id);
      const { reviewDecision, reviewNotes } = req.body;

      if (!reviewDecision) {
        return res.status(400).json({ message: "Review decision required" });
      }

      const newStatus = reviewDecision === "cleared" ? "cleared" : "reviewed";

      const updated = await storage.updateSubmission(id, {
        reviewedBy: userId,
        reviewDecision,
        reviewNotes: reviewNotes || "",
        reviewedAt: new Date(),
        status: newStatus,
      });

      await storage.createAuditLog({
        userId,
        action: "review_completed",
        entityType: "submission",
        entityId: id,
        details: { decision: reviewDecision, notes: reviewNotes },
      });

      await triggerWebhooks("review_completed", {
        submissionId: id,
        reviewDecision,
        reviewedBy: userId,
      });

      sendReviewCompletedEmail({
        studentName: updated.studentName,
        studentEmail: updated.studentEmail,
        assignmentTitle: updated.assignmentTitle,
        reviewDecision,
        reviewNotes: reviewNotes || undefined,
        submissionId: id,
      }).catch(err => console.error("Email error:", err));

      if (reviewDecision === "violation") {
        await triggerWebhooks("policy_violated", {
          submissionId: id,
          reviewDecision,
          studentName: updated.studentName,
          assignmentTitle: updated.assignmentTitle,
        });
      }

      res.json(updated);
    } catch (err) {
      console.error("Review error:", err);
      res.status(500).json({ message: "Failed to submit review" });
    }
  });

  // =====================
  // POLICIES
  // =====================

  app.get("/api/policies", isAuthenticated, async (_req, res) => {
    try {
      const policies = await storage.getPolicies();
      res.json(policies);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch policies" });
    }
  });

  app.get("/api/policies/department/:department", isAuthenticated, async (req, res) => {
    try {
      const dept = decodeURIComponent(req.params.department);
      const activePolicies = await storage.getActivePolicies(dept);
      res.json(activePolicies);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch department policies" });
    }
  });

  app.post("/api/policies", isAuthenticated, requireRole("admin", "faculty"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const parsed = insertPolicySchema.parse({ ...req.body, userId });
      const policy = await storage.createPolicy({ ...parsed, userId });

      await storage.createAuditLog({
        userId,
        action: "policy_created",
        entityType: "policy",
        entityId: policy.id,
        details: { name: policy.name, department: policy.department },
      });

      res.status(201).json(policy);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Failed to create policy" });
    }
  });

  app.patch("/api/policies/:id", isAuthenticated, requireRole("admin", "faculty"), async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updatePolicy(id, req.body);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: "Failed to update policy" });
    }
  });

  app.delete("/api/policies/:id", isAuthenticated, requireRole("admin", "faculty"), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deletePolicy(id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete policy" });
    }
  });

  // =====================
  // AUDIT LOGS
  // =====================

  app.get("/api/audit-logs", isAuthenticated, requireRole("admin", "faculty"), async (_req, res) => {
    try {
      const logs = await storage.getAuditLogs();
      res.json(logs);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch audit logs" });
    }
  });

  // =====================
  // WEBHOOKS
  // =====================

  app.get("/api/webhooks", isAuthenticated, async (_req, res) => {
    try {
      const webhooks = await storage.getWebhooks();
      res.json(webhooks);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch webhooks" });
    }
  });

  app.post("/api/webhooks", isAuthenticated, requireRole("admin"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const parsed = insertWebhookConfigSchema.parse({ ...req.body, userId });
      const webhook = await storage.createWebhook({ ...parsed, userId });

      await storage.createAuditLog({
        userId,
        action: "webhook_created",
        entityType: "webhook",
        entityId: webhook.id,
        details: { name: webhook.name, event: webhook.triggerEvent },
      });

      res.status(201).json(webhook);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Failed to create webhook" });
    }
  });

  app.patch("/api/webhooks/:id", isAuthenticated, requireRole("admin"), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateWebhook(id, req.body);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: "Failed to update webhook" });
    }
  });

  app.delete("/api/webhooks/:id", isAuthenticated, requireRole("admin"), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteWebhook(id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete webhook" });
    }
  });

  app.post("/api/webhooks/:id/test", isAuthenticated, requireRole("admin"), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const result = await testWebhook(id);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to test webhook" });
    }
  });

  // =====================
  // EMAIL NOTIFICATIONS
  // =====================

  app.get("/api/email-configs", isAuthenticated, async (_req, res) => {
    try {
      const configs = await storage.getEmailConfigs();
      res.json(configs);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch email configs" });
    }
  });

  app.get("/api/email-status", isAuthenticated, async (_req, res) => {
    res.json({ configured: isEmailConfigured() });
  });

  app.post("/api/email-configs", isAuthenticated, requireRole("admin"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const parsed = insertEmailNotificationConfigSchema.parse({ ...req.body, userId });
      const config = await storage.createEmailConfig({ ...parsed, userId });

      await storage.createAuditLog({
        userId,
        action: "email_config_created",
        entityType: "email_notification",
        entityId: config.id,
        details: { event: config.eventType, recipient: config.recipientEmail },
      });

      res.status(201).json(config);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Failed to create email config" });
    }
  });

  app.patch("/api/email-configs/:id", isAuthenticated, requireRole("admin"), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateEmailConfig(id, req.body);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: "Failed to update email config" });
    }
  });

  app.delete("/api/email-configs/:id", isAuthenticated, requireRole("admin"), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteEmailConfig(id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete email config" });
    }
  });

  // =====================
  // DASHBOARD STATS
  // =====================

  app.get("/api/stats", isAuthenticated, async (_req, res) => {
    try {
      const submissions = await storage.getSubmissions();
      const policies = await storage.getPolicies();
      const logs = await storage.getAuditLogs();

      const total = submissions.length;
      const flagged = submissions.filter(s => s.status === "flagged").length;
      const reviewed = submissions.filter(s => s.status === "reviewed" || s.status === "cleared").length;
      const avgScore = total > 0
        ? Math.round((submissions.reduce((a, s) => a + (s.aiScore || 0), 0) / total) * 10) / 10
        : 0;

      res.json({
        totalSubmissions: total,
        flaggedSubmissions: flagged,
        reviewedSubmissions: reviewed,
        averageAiScore: avgScore,
        activePolicies: policies.filter(p => p.isActive).length,
        recentLogs: logs.slice(0, 10),
      });
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  const coachMessageSchema = z.object({
    content: z.string().min(1).max(50000),
    analysisResult: z.object({
      aiScore: z.number(),
      confidenceLow: z.number(),
      confidenceHigh: z.number(),
      severityLevel: z.string(),
      flaggedSections: z.array(z.object({
        text: z.string(),
        reason: z.string(),
        confidence: z.number(),
      })),
      analysisReport: z.object({
        summary: z.string(),
        patterns: z.array(z.string()),
        recommendation: z.string(),
      }),
    }),
    messages: z.array(z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string().max(4000),
    })).max(20),
  });

  app.post("/api/assist/coach", isAuthenticated, async (req: any, res) => {
    try {
      const parsed = coachMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid request", errors: parsed.error.errors });
      }

      const { content, analysisResult, messages } = parsed.data;

      const OpenAI = (await import("openai")).default;
      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const systemPrompt = `You are a helpful academic writing coach for students. A student has submitted their work for AI content detection and received the following results:

AI Involvement Score: ${analysisResult.aiScore}% (Confidence: ${analysisResult.confidenceLow}%-${analysisResult.confidenceHigh}%)
Severity: ${analysisResult.severityLevel}

Analysis Summary: ${analysisResult.analysisReport.summary}

Patterns Detected:
${analysisResult.analysisReport.patterns.map(p => `- ${p}`).join("\n")}

Flagged Sections:
${analysisResult.flaggedSections.map((s, i) => `${i + 1}. "${s.text}" — Reason: ${s.reason} (${s.confidence}% confidence)`).join("\n")}

Recommendation: ${analysisResult.analysisReport.recommendation}

Your role:
- Help the student understand WHY specific sections were flagged
- Suggest concrete rewrites that sound more natural and personal
- Encourage adding personal voice, specific examples, and unique perspectives
- When suggesting rewrites, show the original text and your improved version side by side
- Be encouraging and supportive — the goal is learning, not punishment
- Keep responses concise and actionable
- If the student shares revised text, compare it to the original and highlight improvements

The student's original submission (for reference):
---
${content.substring(0, 3000)}${content.length > 3000 ? "\n[...truncated]" : ""}
---`;

      const chatMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
        { role: "system", content: systemPrompt },
        ...messages.slice(-10),
      ];

      const response = await openai.chat.completions.create({
        model: "gpt-5-mini",
        messages: chatMessages,
        max_completion_tokens: 8192,
      });

      const choice = response.choices[0];
      const msg = choice?.message;
      console.log("Coach raw response:", JSON.stringify(response, null, 2).substring(0, 2000));

      let reply = "";
      if (msg?.content) {
        reply = msg.content;
      } else if ((msg as any)?.refusal) {
        reply = `The AI declined: ${(msg as any).refusal}`;
      } else if (typeof msg === "object" && msg !== null) {
        const msgAny = msg as any;
        for (const key of Object.keys(msgAny)) {
          if (typeof msgAny[key] === "string" && msgAny[key].length > 10 && key !== "role") {
            reply = msgAny[key];
            break;
          }
        }
      }

      if (!reply) {
        reply = "I'm sorry, I couldn't generate a response. Please try again.";
      }

      res.json({ reply });
    } catch (err: any) {
      console.error("Coach chat error:", err?.message || err);
      const detail = err?.message || "Failed to get coaching response";
      res.status(500).json({ message: detail });
    }
  });

  return httpServer;
}
