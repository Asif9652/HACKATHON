# Brief Ready frontend

## Run in VS Code

1. Install Node.js 22.12 or newer.
2. For the full application, open the top-level `BriefReady` folder in VS Code. The frontend source files are directly inside this `frontend` folder; do not move them into another `src` folder.
3. From the project root, install dependencies with `npm run setup`. To install only this app while working inside this folder, run:

   ```powershell
   npm ci
   Copy-Item .env.example .env
   ```

4. Edit `.env` and add your Supabase project URL, public publishable key, and backend API URL.
5. Start the app:

   ```powershell
   npm run dev
   ```

Vite prints the local URL, normally `http://localhost:5173`. After a fresh extraction, unresolved package imports in the editor are expected until dependencies are installed. If VS Code still shows stale diagnostics afterward, run **TypeScript: Restart TS Server** from the Command Palette.

In Supabase Auth URL configuration, set the local site URL and allow `http://localhost:5173/**` for sign-in redirects and password recovery. For phone OTP, enable Phone under Auth Providers and configure an SMS provider. For Google, X/Twitter, and GitHub, create OAuth apps and enter their credentials in the Supabase dashboard. Provider secrets belong in Supabase Auth settings, never in frontend environment variables.

## VS Code extensions

These help with editing; Node.js and npm run the app.

- **Tailwind CSS IntelliSense** — `bradlc.vscode-tailwindcss`
- **Prettier - Code formatter** — `esbenp.prettier-vscode`
- **Dotenv Official** — `dotenv.dotenv-vscode`
- TypeScript and JavaScript language support is built into VS Code.

## Backend and secrets

The UI signs in with Supabase Auth and sends authenticated requests to the Express API at `VITE_API_BASE_URL`. The backend must be running and configured for CORS from the Vite origin. Use the Supabase public publishable key in the browser. Keep Gemini keys and Supabase secret/service-role keys in the backend environment, never in a `VITE_*` variable.

`WorkspacePage.tsx` is the signed-in landing page. It sends client requests to the authenticated backend `POST /api/briefs` route and displays the problem statement, expected output, evidence, checklist, questions, and Confirmed/Unclear/Missing requirements returned by that API. `ChatPage.tsx` is the separate chat-history view and uses the encrypted conversation routes. Apply database migrations 001–003 and configure the backend master wrapping key before using saved briefs or chat. See `../backend/README.md` and `../database/README.md`.
