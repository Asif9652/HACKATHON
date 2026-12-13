import "dotenv/config";
import { z } from "zod";

const rawEnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z.string().url().default("http://localhost:5173"),
  SUPABASE_URL: z.string().url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  SUPABASE_ANON_KEY: z.string().min(1).optional(),
  DATA_ENCRYPTION_MASTER_KEYS: z.string().min(1),
  DATA_ENCRYPTION_ACTIVE_KEY_VERSION: z.string().trim().min(1).default("v1"),
  GEMINI_API_KEY: z.string().trim().optional(),
  GEMINI_MODEL: z.string().trim().min(1).default("gemini-4-hydrogen"),
  GEMINI_THINKING_LEVEL: z.enum(["low", "medium", "high"]).default("medium"),
});

const parsed = rawEnvSchema.parse(process.env);
const publishableKey = parsed.SUPABASE_PUBLISHABLE_KEY || parsed.SUPABASE_ANON_KEY;
if (!publishableKey) {
  throw new Error("Set SUPABASE_PUBLISHABLE_KEY in backend/.env (the legacy SUPABASE_ANON_KEY is also accepted).");
}

let masterKeys: Record<string, string>;
try {
  const value: unknown = JSON.parse(parsed.DATA_ENCRYPTION_MASTER_KEYS);
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected a JSON object mapping key versions to base64 keys.");
  }
  masterKeys = value as Record<string, string>;
} catch (error) {
  throw new Error(`DATA_ENCRYPTION_MASTER_KEYS must be valid JSON: ${error instanceof Error ? error.message : "invalid value"}`);
}

if (!masterKeys[parsed.DATA_ENCRYPTION_ACTIVE_KEY_VERSION]) {
  throw new Error("DATA_ENCRYPTION_ACTIVE_KEY_VERSION must exist in DATA_ENCRYPTION_MASTER_KEYS.");
}

for (const [version, encodedKey] of Object.entries(masterKeys)) {
  const key = Buffer.from(encodedKey, "base64");
  if (key.length !== 32) {
    throw new Error(`The encryption master key for version '${version}' must decode to exactly 32 bytes.`);
  }
}

export const env = {
  ...parsed,
  SUPABASE_PUBLISHABLE_KEY: publishableKey,
  DATA_ENCRYPTION_MASTER_KEYS: masterKeys,
};
