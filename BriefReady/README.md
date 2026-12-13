# Brief Ready

Brief Ready turns a client's original request into an engineer-facing brief: a problem statement, expected output, six requirement classifications, evidence, a checklist, and client questions. It includes a React/Vite frontend, an Express API, Supabase Auth/Postgres, encrypted brief and chat storage, and server-side Gemini analysis.

## Requirements

- Node.js 22.12 or newer and npm
- A Supabase project
- A Gemini API key for request analysis and chat

## First-time setup

### 1. Create the database schema

In Supabase Dashboard → SQL Editor, run the three SQL files in order: `database/migrations/001_create_briefs.sql`, `002_encrypt_briefs_per_user.sql`, and `003_private_profiles_and_chat_history.sql`. See [database/README.md](database/README.md) before applying them, especially if the project already has saved briefs.

### 2. Configure Supabase Auth

In Authentication URL settings, set the local site URL to `http://localhost:5173` and add `http://localhost:5173/**` to allowed redirects. Under Sign In / Providers, enable Google, GitHub, and X/Twitter. Create each OAuth app, use the callback URL shown by Supabase (usually `https://<project-ref>.supabase.co/auth/v1/callback`), and enter the provider credentials in Supabase. For phone sign-in, enable Phone and configure an SMS provider; users enter numbers in international format and SMS may have provider costs or delivery limits. Never put provider client secrets in frontend `.env`.

### 3. Configure and start the backend

From the project root:

```powershell
Copy-Item backend/.env.example backend/.env
```

Edit `backend/.env` with your Supabase project URL, publishable key, and Gemini API key. Generate a base64 encryption master key:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Paste that value into `DATA_ENCRYPTION_MASTER_KEYS` in JSON form, such as `{"v1":"PASTE_OUTPUT_HERE"}`. Set `GEMINI_API_KEY` for AI analysis and chat. If the key is missing or the AI provider fails, the backend displays an error instead of presenting a rule-based result as AI. Keep `backend/.env` private and backed up.

In a VS Code terminal:

```powershell
npm run setup
npm run dev:backend
```

The API listens at `http://localhost:4000`; check `http://localhost:4000/health`.

### 4. Configure and start the frontend

In a second terminal, copy `frontend/.env.example` to `frontend/.env`. Set the Supabase project URL and public publishable key. Keep `VITE_API_BASE_URL=http://localhost:4000/api` for local development.

```powershell
npm run dev:frontend
```

Open the local URL printed by Vite (normally `http://localhost:5173`). After installing dependencies, if VS Code still shows stale type errors, run **TypeScript: Restart TS Server** from the Command Palette.

## How request analysis works

After login, the user lands in a chat-style workspace. The browser sends a pasted request to `POST /api/briefs` with the signed-in user's Supabase access token. The API verifies that token, calls Gemini from the backend, validates the result, checks evidence against the source request, encrypts the brief, and stores it under that user. The result includes the problem statement, expected output, and exactly these six classifications: goal, deliverables, audience, timeline, budget, and style. Statuses are `Confirmed`, `Unclear`, or `Missing`.

Gemini credentials and the database encryption master key are backend-only. The frontend must never call Gemini directly or contain these secrets.

Supabase Auth handles email/password, phone OTP, and configured OAuth sign-in. Passwords are never exposed to the project host. The database policies keep chats and briefs private to their owning accounts; the app intentionally does not provide an operator route to view another user's content. This backend can scale out as a stateless service, but no plan provides infinite concurrency. Capacity depends on your host, Supabase database plan, Gemini quota, and rate limits. See [backend/README.md](backend/README.md).

## Build

```powershell
npm run build
```

For key handling and data privacy details, see [backend/README.md](backend/README.md) and [database/README.md](database/README.md).
