# Brief Ready database

This folder contains SQL migrations for Supabase Postgres. It is source code for the schema; it is not a live database or a database backup.

## Apply migrations

For a new, empty Supabase project, run these in **Dashboard → SQL Editor**, in order:

1. `migrations/001_create_briefs.sql`
2. `migrations/002_encrypt_briefs_per_user.sql`
3. `migrations/003_private_profiles_and_chat_history.sql`

Migration 002 stops if any rows already exist in `briefs`, since those rows contain plaintext from the legacy schema. Do not delete rows just to pass this check. Back up existing data and plan a backend-assisted encryption migration first. The application backend expects the encrypted schema from migrations 001–003.

## Tables and responsibilities

- `public.briefs`: owner and timestamps plus encrypted brief payload. The legacy content columns are constrained to `NULL` after migration 002.
- `public.user_encryption_keys`: per-user encrypted data keys (DEKs), wrapped by a backend-only master key. Raw DEKs are never stored.
- `public.profiles`: optional display name and Auth user ID. Supabase Auth stores and verifies login credentials; this table must not contain passwords.
- `public.conversations`: owner metadata and encrypted chat title.
- `public.chat_messages`: owner, role and timestamps plus encrypted message content. Composite foreign keys prevent connecting a message to another owner's conversation.

Migrations enable and force Row Level Security (RLS), with owner policies based on `auth.uid()`. The backend sends each verified user's access token with database requests. It must not use a service-role key for application queries.

## Encryption model

The backend generates a different random 32-byte AES-256-GCM data key for each user. It encrypts brief JSON, conversation titles, and user/assistant chat messages before storing them. For every value, the database stores ciphertext, a fresh 12-byte nonce, a 16-byte authentication tag, and a data-key version. Authenticated associated data binds ciphertext to the user, record, and key version.

The database stores each data key only in wrapped form. A separate 32-byte master wrapping key stays in `backend/.env` for local development or in a managed secret store/KMS for deployment. Never add either key to source control, the browser, or a `VITE_*` variable. Back up the master key securely and keep old master-key versions until their wrapped data keys have been rotated.

This is encryption at rest with backend decryption, not end-to-end encryption against the backend operator or Gemini. The API must decrypt content to analyze it or send it to Gemini. Production traffic must use HTTPS.

## Connect the app

1. Apply all three migrations to a new/compatible Supabase project.
2. Configure `backend/.env` with `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `DATA_ENCRYPTION_MASTER_KEYS`, and `GEMINI_API_KEY`.
3. Configure `frontend/.env` with `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_API_BASE_URL=http://localhost:4000/api`.
4. Run the backend and frontend using the root `README.md` instructions.

Do not expose these tables to unauthenticated clients. The frontend should access briefs and chat through the authenticated Express API, not query the encrypted tables directly.
