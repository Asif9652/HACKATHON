import { createClient } from "@supabase/supabase-js";
import type { RequestHandler } from "express";
import { env } from "../config/env.js";

const authClient = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});

export const authenticate: RequestHandler = async (request, response, next) => {
  const authorization = request.header("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : "";

  if (!token) {
    response.status(401).json({ error: "Sign in to continue." });
    return;
  }

  try {
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data.user) {
      response.status(401).json({ error: "Your session is invalid or expired. Please sign in again." });
      return;
    }

    response.locals.userId = data.user.id;
    response.locals.userEmail = data.user.email ?? undefined;
    response.locals.accessToken = token;
    next();
  } catch {
    response.status(401).json({ error: "Couldn’t verify your session. Please sign in again." });
  }
};
