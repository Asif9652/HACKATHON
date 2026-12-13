# Brief Ready backend

Express API for brief analysis, saved briefs, and private chat history. Gemini is called only from this server. The frontend sends the signed-in user's Supabase access token to the API; database queries use that token so Supabase Row Level Security (RLS) applies.

## Setup

1. Use Node.js 22.12 or newer.
2. Run the database migrations in order from `../database/README.md`.
3. From this folder, install dependencies and create the environment file:

   ```powershell
   npm ci
   Copy-Item .env.example .env
   ```

4. Generate a private 32-byte master wrapping key:

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
   ```

   Put the output in `DATA_ENCRYPTION_MASTER_KEYS` in `.env` as JSON, for example `{"v1":"PASTE_OUTPUT_HERE"}`. Keep this value secret and backed up. Losing it means encrypted briefs and chats cannot be decrypted.

5. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `GEMINI_API_KEY`. Gemini is required for request analysis and chat. If it is not configured or returns an error, the backend returns a clear error to the frontend instead of presenting a rule-based result as AI output.
6. Start the API:

   ```powershell
   npm run dev
   ```

   Check `http://localhost:4000/health` for `{ "status": "ok" }`.

## Routes

All `/api` routes except health require `Authorization: Bearer <Supabase access token>`.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/briefs` | List the signed-in user's decrypted briefs |
| `POST` | `/api/briefs` | Analyze a client request and save the encrypted result |
| `GET` | `/api/briefs/:id` | Get one owned brief |
| `PATCH` | `/api/briefs/:id` | Re-analyze an edited request and update its encrypted brief |
| `DELETE` | `/api/briefs/:id` | Delete an owned brief |
| `GET` | `/api/conversations` | List owned conversations |
| `POST` | `/api/conversations` | Create an encrypted conversation |
| `GET` | `/api/conversations/:id/messages` | Read owned, decrypted chat history |
| `POST` | `/api/conversations/:id/messages` | Ask Gemini and save the encrypted user/assistant exchange |
| `DELETE` | `/api/conversations/:id` | Delete a conversation and its messages |

Brief analysis returns `problemStatement`, `expectedOutput`, and six requirements (`goal`, `deliverables`, `audience`, `timeline`, `budget`, `style`). Every requirement has exactly one status: `Confirmed`, `Unclear`, or `Missing`. Evidence is checked against the exact source request before it is returned.

## Data privacy

- Supabase Auth owns login credentials; this API never reads or stores a user's password.
- Each account gets a random 32-byte AES-256-GCM data key. The database stores only that key wrapped by the backend master key.
- Brief payloads, chat titles, and chat message contents are encrypted before database writes. Each encrypted value uses a fresh nonce and authenticated context bound to its owner and record ID.
- The backend uses the publishable Supabase key with the caller's verified access token, not a secret/service-role key. RLS remains active for every app query.
- The backend must decrypt prompts to send them to Gemini when the AI feature is used. This is not end-to-end encryption against the API operator or Gemini. Use HTTPS in production and configure Gemini data handling appropriately.
- Keep old wrapping-key versions configured until all data keys wrapped by them have been rotated. Back up the wrapping keys securely; losing a key version can make the affected user's data unreadable.
- Passwords are handled by Supabase Auth and are not readable by the host. This app intentionally has no route for an operator to view passwords or another user's private brief/chat content. RLS is owner-only.

## Capacity and deployment

No application can promise an infinite number of simultaneous users. This API is stateless and can run on multiple instances, while Supabase/Postgres and Gemini provide the shared services. Actual capacity depends on hosting resources, Supabase plan/database limits, Gemini quotas, and network latency. The included rate limiter uses in-memory counters suitable for a single demo instance; use a shared Redis-backed rate-limit store before running multiple API replicas so limits are consistent across instances.

## Build

```powershell
npm run build
npm start
```
