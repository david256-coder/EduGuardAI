# EduGuard AI - AI Governance & Academic Integrity Platform

## Overview
EduGuard AI is a production-ready AI governance platform for academic institutions (IIT Patna capstone project). It analyzes student submissions for AI-generated content, enforces academic policies, provides faculty review workflows, and integrates with make.com for automation.

## Tech Stack
- **Frontend**: React + TypeScript, Vite, TanStack Query, wouter, shadcn/ui
- **Backend**: Express.js, Drizzle ORM, PostgreSQL (Supabase)
- **AI**: OpenAI (via Replit AI Integrations, gpt-5-mini model)
- **Auth**: Supabase Auth (email/password) with role-based access control (admin/faculty/student)
- **Automation**: make.com webhook integration, SendGrid email notifications
- **Document Parsing**: multer (file upload), pdf-parse (PDF), mammoth (DOCX)
- **Design**: Retro terminal theme with VT323/Space Mono fonts, green primary (#158 55% 32%)

## Architecture
- `shared/schema.ts` - Drizzle schema + Zod validation (submissions, policies, auditLogs, webhookConfigs, emailNotificationConfigs)
- `shared/models/auth.ts` - User model with role field (admin/faculty/student), sessions table
- `server/routes.ts` - All API endpoints with auth + role-based middleware
- `server/storage.ts` - Database CRUD interface (DatabaseStorage class)
- `server/supabase.ts` - Server-side Supabase client
- `server/ai-detection.ts` - OpenAI-powered AI content detection engine
- `server/file-parser.ts` - Document upload parsing (PDF, DOCX, TXT)
- `server/email-service.ts` - SendGrid email notification service
- `server/webhook-service.ts` - make.com webhook dispatch service
- `server/seed.ts` - Sample data seeder
- `server/replit_integrations/auth/replitAuth.ts` - Supabase JWT verification middleware (isAuthenticated)
- `server/replit_integrations/auth/routes.ts` - Auth API routes (login, register, logout, user sync, config)
- `server/replit_integrations/auth/storage.ts` - User CRUD with role-preserving upsert, first user = admin
- `client/src/lib/supabase.ts` - Frontend Supabase client (lazy-initialized from /api/auth/config)
- `client/src/lib/queryClient.ts` - TanStack Query client with Supabase auth token injection
- `client/src/hooks/use-auth.ts` - Auth hook using Supabase session + backend user profile
- `client/src/pages/auth.tsx` - Login/register page with email/password
- `client/src/pages/landing.tsx` - Landing page (links to /auth)
- `client/src/pages/` - All page components (landing, auth, dashboard, detect, submissions, review, policies, analytics, automations, users)
- `client/src/components/` - Shared components (app-sidebar with role-aware nav, retro-decorations, theme-provider)

## Authentication Flow (Supabase Email/Password)
1. User visits landing page, clicks "Log In" or "Get Started" -> navigates to /auth
2. Auth page shows login form (or register form via toggle)
3. Frontend calls Supabase Auth SDK (signInWithPassword / signUp)
4. On success, Supabase returns JWT access token stored in browser
5. Frontend fetches /api/auth/user with Bearer token -> backend verifies JWT via Supabase, upserts user in public.users table
6. All subsequent API calls include Bearer token in Authorization header (auto-injected by queryClient)
7. Backend isAuthenticated middleware extracts and validates JWT, populates req.user.claims.sub
8. First user to register automatically becomes admin; subsequent users default to faculty

## Key Features
1. **Role-Based Access Control** - Three roles: admin (full access), faculty (review + detect), student (self-check only)
2. **AI Detection Engine** - Submit text or upload documents (PDF/DOCX/TXT), get AI involvement score with confidence intervals, flagged sections, evidence reports
3. **Writing Coach Chat** - After analysis, students can chat with an AI coach to understand flagged sections, get rewrite suggestions, and improve their content. Includes quick action buttons for common tasks. Chat is in-memory (no persistence).
4. **Document Upload & Parsing** - Upload PDF, DOCX, or TXT files, auto-extract text for analysis
4. **Policy Engine** - Create/manage AI usage policies per department with max score thresholds (admin/faculty)
5. **Faculty Review** - Human-in-the-loop review workflow for flagged submissions (admin/faculty)
6. **Analytics** - Department-level breakdown, severity distribution, status overview (admin/faculty)
7. **Automations** - make.com webhook integration for automated alerts on events (admin only)
8. **Email Notifications** - SendGrid-powered email alerts for flagged submissions, review decisions, high severity detections
9. **User Management** - Admin-only page to view all users and change roles
10. **Role-Specific Dashboards** - Admin sees full system overview + user stats, faculty sees submissions + review queue, student sees self-check portal
11. **Audit Trail** - Immutable log of all system actions

## RBAC (Role-Based Access Control)
- **Admin**: Full system access - all submissions, policies, analytics, automations, user management, audit logs
- **Faculty**: Submit/detect AI content, review flagged submissions, manage policies, view analytics
- **Student**: Self-check submissions, view own submission history only
- First user to register automatically becomes admin
- Role preserved across login sessions (not overwritten on upsert)
- Backend enforces roles via `requireRole()` middleware; frontend uses `RoleGuard` component

## API Routes
- `GET /api/auth/config` - Returns Supabase URL and anon key for frontend client
- `GET /api/auth/user` - Get current user profile (requires Bearer token, auto-creates via upsert if missing)
- `POST /api/auth/sync` - Sync user metadata (firstName, lastName) after registration (requires Bearer token)
- `POST /api/auth/logout` - Logout
- `GET/PATCH /api/users`, `/api/users/:id/role` - User management (admin only)
- `GET/POST /api/submissions` - List/create submissions (students see only own)
- `POST /api/submissions/upload` - Upload document (multipart/form-data)
- `POST /api/submissions/:id/analyze` - Run AI analysis on submission
- `PATCH /api/submissions/:id/review` - Faculty review decision (admin/faculty)
- `POST /api/detect` - Inline AI detection (no saved submission)
- `GET/POST /api/policies` - List/create policies (admin/faculty)
- `PATCH/DELETE /api/policies/:id` - Update/delete policy (admin/faculty)
- `GET/POST /api/webhooks` - List/create webhooks (admin)
- `PATCH/DELETE /api/webhooks/:id` - Update/delete webhook (admin)
- `POST /api/webhooks/:id/test` - Test webhook (admin)
- `GET/POST /api/email-configs` - List/create email notification configs (admin)
- `PATCH/DELETE /api/email-configs/:id` - Update/delete email config (admin)
- `GET /api/email-status` - Check if SendGrid is configured
- `GET /api/audit-logs` - Get audit logs (admin/faculty)
- `GET /api/stats` - Dashboard statistics

## Environment Variables / Secrets
- `SUPABASE_URL` - Supabase project URL
- `SUPABASE_ANON_KEY` - Supabase anonymous/public API key
- `SUPABASE_DATABASE_URL` - Supabase PostgreSQL connection string (session pooler)
- `SESSION_SECRET` - Express session secret (legacy, may be unused now)
- `SENDGRID_API_KEY` - Optional, for email notifications
- `SENDGRID_FROM_EMAIL` - Optional, sender email for notifications

## Email Notifications
- Requires SENDGRID_API_KEY secret and optionally SENDGRID_FROM_EMAIL env var
- Email notifications will log but not send until SendGrid is configured

## User Preferences
- Dark mode default with retro terminal aesthetic
- VT323 for headings, Space Mono for body text
- Flat lucide-react icons throughout
- Green primary color theme
