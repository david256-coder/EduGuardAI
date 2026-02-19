# EduGuard AI

AI Governance & Academic Integrity Platform built as an IIT Patna capstone project.

EduGuard AI enables universities to analyze student submissions for AI-generated content, enforce configurable academic integrity policies, and provide transparent audit trails.

## Features

- AI content detection with confidence scoring and severity levels
- Three user roles: Admin, Faculty, Student
- Faculty review workflow for flagged submissions
- Configurable department-level policies with AI score thresholds
- Analytics dashboard with submission trends
- Writing coach chatbot to help students improve flagged work
- Webhook automations (make.com) and email notifications (SendGrid)
- Immutable audit log for all actions
- Document upload support (PDF, DOCX, TXT)

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui
- **Backend**: Express.js, TypeScript
- **Database**: PostgreSQL via Drizzle ORM
- **Auth**: Supabase Auth (email/password)
- **AI**: OpenAI API for content detection and writing coach

## Prerequisites

- [Node.js](https://nodejs.org/) v20 or later
- [npm](https://www.npmjs.com/) v10 or later
- [PostgreSQL](https://www.postgresql.org/) 15 or later (local install or hosted)
- A [Supabase](https://supabase.com/) project (free tier works)
- An [OpenAI](https://platform.openai.com/) API key

## Project Structure

```
EduGuardAI/
├── client/              # React frontend (Vite SPA)
│   └── src/
│       ├── components/  # UI components (shadcn/ui based)
│       ├── hooks/       # Custom React hooks
│       ├── lib/         # Utilities (API client, auth helpers)
│       └── pages/       # Route pages
├── server/              # Express.js backend
│   ├── routes.ts        # API route definitions
│   ├── storage.ts       # Database access layer (IStorage interface)
│   ├── ai-detection.ts  # OpenAI-based AI content analysis
│   ├── file-parser.ts   # PDF/DOCX/TXT document parsing
│   ├── db.ts            # Database connection
│   └── supabase.ts      # Supabase client setup
├── shared/              # Shared code (used by both client and server)
│   ├── schema.ts        # Drizzle ORM table definitions
│   └── models/          # Auth and chat data models
├── drizzle.config.ts    # Drizzle Kit configuration
├── vite.config.ts       # Vite build configuration
├── tailwind.config.ts   # Tailwind CSS configuration
└── package.json         # Dependencies and scripts
```

## Local Setup

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd EduGuardAI
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up Supabase

1. Go to [supabase.com](https://supabase.com/) and create a new project
2. In your Supabase dashboard, go to **Settings > API** and note:
   - **Project URL** (e.g., `https://xxxxx.supabase.co`)
   - **anon/public key** (starts with `eyJ...`)
3. Go to **Settings > Database** and copy the **Connection string** (URI format).
   It looks like: `postgresql://postgres.xxxxx:password@aws-0-region.pooler.supabase.com:6543/postgres`
4. In Supabase **Authentication > Providers**, make sure **Email** provider is enabled

### 4. Set up OpenAI

1. Go to [platform.openai.com](https://platform.openai.com/) and create an API key
2. Note your API key (starts with `sk-...`)

### 5. Configure environment variables

Create a `.env` file in the `EduGuardAI/` root directory:

```env
# Supabase
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_DATABASE_URL=postgresql://postgres.xxxxx:password@aws-0-region.pooler.supabase.com:6543/postgres

# OpenAI
OPENAI_API_KEY=sk-your-openai-api-key

# Optional: SendGrid for email notifications
# SENDGRID_API_KEY=your-sendgrid-api-key
# SENDGRID_FROM_EMAIL=noreply@yourdomain.com
```

> **Note**: If running outside Replit, the app reads `OPENAI_API_KEY` and `OPENAI_BASE_URL` (defaults to OpenAI's standard endpoint). Inside Replit, it uses `AI_INTEGRATIONS_OPENAI_API_KEY` and `AI_INTEGRATIONS_OPENAI_BASE_URL` instead.

### 6. Update the OpenAI config for local use

The project's AI detection module may reference Replit-specific environment variable names. For local development, ensure `server/ai-detection.ts` can find your key. You can either:

- Set `AI_INTEGRATIONS_OPENAI_API_KEY` in your `.env` to your OpenAI key, or
- Update the OpenAI client initialization in `server/ai-detection.ts` to use `OPENAI_API_KEY`:

```typescript
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});
```

### 7. Push the database schema

This creates all necessary tables in your Supabase PostgreSQL database:

```bash
DATABASE_URL=your-connection-string npx drizzle-kit push
```

Or if `SUPABASE_DATABASE_URL` is already in your `.env`:

```bash
npm run db:push
```

### 8. Start the development server

```bash
npm run dev
```

The app will be available at **http://localhost:5000**.

The dev server runs Express with Vite middleware, providing hot module replacement for frontend changes.

### 9. First-time login

1. Open http://localhost:5000 and click **Log In**
2. Register with an email and password through Supabase Auth
3. The **first user** to register automatically gets the **admin** role
4. Subsequent users default to the **faculty** role (admins can change roles later)

## Available Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start development server with HMR (port 5000) |
| `npm run build` | Build frontend (Vite) and bundle server (esbuild) |
| `npm start` | Run production build |
| `npm run check` | TypeScript type checking |
| `npm run db:push` | Push Drizzle schema changes to the database |

## Building for Production

```bash
npm run build
npm start
```

This builds the React frontend into `dist/public/` and bundles the Express server into `dist/index.cjs`. The production server serves the static frontend and API from the same port.

## Environment Variables Reference

| Variable | Required | Description |
|---|---|---|
| `SUPABASE_URL` | Yes | Your Supabase project URL |
| `SUPABASE_ANON_KEY` | Yes | Your Supabase anon/public API key |
| `SUPABASE_DATABASE_URL` | Yes | PostgreSQL connection string from Supabase |
| `OPENAI_API_KEY` | Yes | OpenAI API key for AI detection and writing coach |
| `SENDGRID_API_KEY` | No | SendGrid API key for email notifications |
| `SENDGRID_FROM_EMAIL` | No | Sender email for SendGrid notifications |
| `DATABASE_URL` | No | Alternative to `SUPABASE_DATABASE_URL` |

## User Roles

| Role | Capabilities |
|---|---|
| **Admin** | Full access: manage users, policies, view all submissions, analytics, automations |
| **Faculty** | Review submissions, view analytics for their department |
| **Student** | Submit work for AI analysis, use writing coach, view own submissions |

## License

MIT
