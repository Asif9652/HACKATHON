import { rateLimit } from "express-rate-limit";

export const analyzeRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  // Auth middleware runs first, so users behind the same office/mobile IP get
  // separate limits. Replace the default in-memory store with Redis when
  // running multiple API replicas in production.
  keyGenerator: (_request, response) => `user:${String(response.locals.userId ?? "unknown")}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many AI requests. Wait a few minutes and try again." },
});
