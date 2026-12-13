# Brief Ready: beginner setup in VS Code

Follow these steps in order. The project has three folders: `frontend` (website), `backend` (API and Gemini), and `database` (SQL migrations for Supabase). The database folder does not run as a local server; you apply its SQL files to your Supabase project.

## 1. Install the tools

1. Install Node.js 22.12 or newer. This includes npm.
2. Install VS Code.
3. Download and extract `brief-ready-submission.zip` into a new folder. The ZIP contains a `BriefReady` folder.
4. In VS Code, choose **File → Open Folder…** and open the extracted `BriefReady` folder. Open the top-level folder containing `frontend`, `backend`, and `database`; do not open the ZIP itself or move the frontend files into a new `src` folder.
5. Open **Terminal → New Terminal**. Confirm the terminal is at the project root:

   ```powershell
   Get-Location
   Get-ChildItem
   ```

   You should see `frontend`, `backend`, `database`, `package.json`, and `README.md`.

Check Node and npm:

```powershell
node -v
npm -v
```

`node -v` should show `v22.12.0` or a newer version.

## 2. Create a Supabase project and run the database SQL

1. Create a project in the Supabase dashboard and wait for it to finish setting up.
2. Open the project's **SQL Editor**.
3. In VS Code, open `database/migrations/001_create_briefs.sql`. Copy its full contents, paste into Supabase SQL Editor, and run it.
4. Repeat with `002_encrypt_briefs_per_user.sql`, then `003_private_profiles_and_chat_history.sql`, in that order. Run each file once and wait for success before running the next.
5. This migration set is intended for a new, empty project. Migration 002 deliberately stops if the old `briefs` table already contains plaintext data. If you have existing briefs, do not delete them to bypass the check; back them up and plan a data migration first.

The application uses the Supabase URL and **publishable** key. In the project dashboard, open **Connect** or **Settings → API Keys** and copy the project URL and publishable key that begins `sb_publishable_`. Do not use the secret/service-role key in the frontend or in this backend configuration.

## 3. Configure Supabase sign-in

### Email and password

Email/password sign-in works through Supabase Auth. If email confirmation is enabled, a new user must click the confirmation link before logging in.

### Google, GitHub, and X/Twitter

For each provider you want to offer:

1. In Supabase, open **Authentication → Sign In / Providers** and enable the provider.
2. Create an OAuth application with that provider.
3. Copy the callback URL shown in the Supabase provider settings into the OAuth application's allowed callback/redirect URL.
4. Put the provider's client ID and secret into the Supabase provider settings. Do not put those secrets in either frontend `.env` file.
5. In Supabase **Authentication → URL Configuration**, set the local Site URL to `http://localhost:5173` and add `http://localhost:5173/**` to the allowed redirect URLs.

Social sign-in buttons will return a configuration error until the corresponding provider is enabled and has valid credentials.

### Phone number and SMS code

1. In Supabase **Authentication → Sign In / Providers**, enable Phone.
2. Configure an SMS provider and its credentials in Supabase Auth.
3. Enter phone numbers in international format, for example `+14155550123`.

SMS delivery may cost money and be subject to provider rate limits and local regulations. The project cannot send phone codes until an SMS provider is configured.

For current setup screens, use the official [Supabase social sign-in guide](https://supabase.com/docs/guides/auth/social-sign-in) and [phone sign-in guide](https://supabase.com/docs/guides/auth/phone-login).

### Optional VS Code extensions

These improve editing but are not needed to run the project: **Tailwind CSS IntelliSense**, **Prettier**, and **Dotenv Official**. TypeScript/JavaScript support is built into VS Code.

## 4. Create the environment files

In the project-root terminal, copy the examples:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

If either `.env` already exists, keep it and edit it instead of overwriting your existing settings.

### Configure `backend/.env`

Open `backend/.env` in VS Code and set:

- `SUPABASE_URL`: your Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: the `sb_publishable_...` key.
- `GEMINI_API_KEY`: your Google AI Studio Gemini API key.
- `DATA_ENCRYPTION_MASTER_KEYS`: a newly generated base64 32-byte key as explained below.
- Keep `PORT=4000`, `CLIENT_ORIGIN=http://localhost:5173`, and `GEMINI_MODEL=gemini-3.8-flash` for local development.

Generate the encryption key in the VS Code terminal:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Copy the output and replace only the placeholder value in the line below. Keep the braces, quotes, and `v1`:

```dotenv
DATA_ENCRYPTION_MASTER_KEYS={"v1":"PASTE_THE_GENERATED_VALUE_HERE"}
DATA_ENCRYPTION_ACTIVE_KEY_VERSION=v1
```

Back up this key securely. If it is lost, encrypted briefs and chats may not be decryptable. Do not commit `.env` files to GitHub or paste the Gemini/encryption key into frontend configuration.

Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/app/apikey) and put it only in `backend/.env`. The backend calls Gemini; the browser does not.

### Configure `frontend/.env`

Set the same project URL and publishable key in `frontend/.env`:

```dotenv
VITE_API_BASE_URL=http://localhost:4000/api
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```

Replace the sample URL and key with your real values. Do not put `GEMINI_API_KEY`, `DATA_ENCRYPTION_MASTER_KEYS`, or a Supabase secret/service-role key in `frontend/.env`. Every `VITE_` value is included in code sent to the browser.

## 5. Install project dependencies

From the project root, run:

```powershell
npm run setup
```

Wait for it to finish without errors. This installs dependencies for both the backend and frontend using their lock files. If VS Code showed missing imports before this step, those errors should clear after installation. If stale red underlines remain, open the Command Palette with **Ctrl+Shift+P** and run **TypeScript: Restart TS Server**.

## 6. Start the backend

In the first VS Code terminal, make sure the current directory is the top-level `BriefReady` folder, then run:

```powershell
npm run dev:backend
```

Keep this terminal open. It should say the API is listening on port 4000. Open this URL in a browser:

```text
http://localhost:4000/health
```

The expected result is JSON similar to:

```json
{"status":"ok","service":"brief-ready-api"}
```

If the server exits immediately, read the first error in the terminal. It usually means `backend/.env` is missing a setting, the encryption key is not exactly 32 bytes after decoding, or the file still contains a placeholder.

## 7. Start the frontend

Open a **second** VS Code terminal at the same project root and run:

```powershell
npm run dev:frontend
```

Keep this terminal open too. Open the local URL Vite prints; it is normally:

```text
http://localhost:5173
```

Do not close either terminal while using the local website.

## 8. Try the complete flow

1. Create an account with email/password, or use a configured phone/OAuth provider.
2. If email confirmation is enabled, confirm the address first. If testing phone login, use the SMS code sent to the number.
3. After sign-in, the Brief Ready request workspace opens.
4. Paste a client request with at least 8 characters and choose **Analyze request**.
5. The frontend sends it to the backend. The backend calls Gemini, validates the response, checks evidence quotes, encrypts the saved brief, and writes it to Supabase under the signed-in user.
6. Review the problem statement, expected output, requirement cards, checklist, and client questions. Saved briefs appear in the recent list and the dashboard.

## 9. Build check

With dependencies installed, run this from the project root:

```powershell
npm run build
```

Both TypeScript builds and the frontend production bundle should complete. A Vite bundle-size warning is not a build failure.

## Common problems

| What you see | What to check |
| --- | --- |
| `Cannot find type definition file for 'vite/client'` or many missing imports | Open the top-level project folder, run `npm run setup` there, then run **TypeScript: Restart TS Server**. Do not move source files out of their included folder layout. |
| Frontend says Supabase URL/key is missing | Confirm `frontend/.env` exists, has the real URL and publishable key, and restart `npm run dev:frontend` after editing it. |
| `ECONNREFUSED` or “Couldn’t reach the brief service” | Start the backend terminal and check `http://localhost:4000/health`. |
| Browser reports a CORS error | Keep `CLIENT_ORIGIN=http://localhost:5173` in `backend/.env` and use Vite's local URL. Restart the backend after editing `.env`. |
| API says migrations are not installed or encrypted DB request failed | Run migrations 001, 002, and 003 once, in order, in the correct Supabase project. |
| Gemini API key/configuration error | Set a valid `GEMINI_API_KEY` in `backend/.env`, keep `GEMINI_MODEL=gemini-3.8-flash`, and restart the backend. |
| Google/GitHub/X sign-in returns provider error | Enable that provider in Supabase Auth, add valid provider credentials there, and confirm its callback/redirect URLs. |
| Phone sign-in does not send a code | Enable Phone and configure an SMS provider in Supabase Auth; check the phone number's international format and provider limits. |
| Migration 002 refuses to run | The database already has rows in the old plaintext `briefs` table. Stop and back up the data; do not delete rows to bypass the migration. |

## Privacy and capacity notes

Passwords are managed by Supabase Auth and are never displayed to the app host. Each user's briefs and chats are protected by owner-only database policies and encrypted at rest. The backend has to decrypt a prompt to send it to Gemini, so this is not end-to-end encryption against the backend or Gemini.

No deployment supports literally infinite simultaneous users. The included rate limit is an in-memory demo setting. A multi-instance production deployment needs shared rate limiting (for example, Redis), suitable hosting/database capacity, and enough Gemini quota.
