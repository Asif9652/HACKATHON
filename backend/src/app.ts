import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { ZodError } from "zod";
import { env } from "./config/env.js";
import { HttpError } from "./utils/httpError.js";
import briefRoutes from "./routes/briefRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import { GeminiServiceError } from "./services/geminiService.js";

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: env.CLIENT_ORIGIN, methods: ["GET", "POST", "PATCH", "DELETE"], allowedHeaders: ["Content-Type", "Authorization"] }));
app.use((request, response, next) => {
  const requestId = randomUUID();
  const startedAt = performance.now();
  response.setHeader("X-Request-Id", requestId);
  response.on("finish", () => {
    const routePath = request.route?.path;
    const route = routePath === undefined ? "unmatched" : `${request.baseUrl}${String(routePath)}`;
    console.info(JSON.stringify({
      event: "http_request_completed",
      requestId,
      method: request.method,
      route,
      status: response.statusCode,
      durationMs: Math.round(performance.now() - startedAt),
    }));
  });
  next();
});
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_request, response) => {
  response.json({ status: "ok", service: "brief-ready-api" });
});

app.use("/api/briefs", briefRoutes);
app.use("/api/conversations", chatRoutes);

app.use((_request, response) => {
  response.status(404).json({ error: "Route not found." });
});

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof GeminiServiceError) {
    response.status(error.statusCode).json({ error: error.message });
    return;
  }
  if (error instanceof HttpError) {
    response.status(error.statusCode).json({ error: error.message });
    return;
  }
  if (error instanceof ZodError) {
    response.status(400).json({ error: error.issues[0]?.message ?? "Request validation failed." });
    return;
  }
  if (error instanceof SyntaxError && "body" in error) {
    response.status(400).json({ error: "Request body must be valid JSON." });
    return;
  }
  console.error("Unhandled API error:", error);
  response.status(500).json({ error: "The server couldn’t complete this request. Please try again." });
};

app.use(errorHandler);
