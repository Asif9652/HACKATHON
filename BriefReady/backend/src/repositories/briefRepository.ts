import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Brief, BriefAnalysis, BriefPayload } from "../schemas/briefSchema.js";
import { briefPayloadSchema } from "../schemas/briefSchema.js";
import { decryptJson, encryptJson, type EncryptedText } from "../services/encryptionService.js";
import { createUserDatabase } from "../services/userDatabase.js";
import { getUserDataKey } from "./userKeyRepository.js";

type EncryptedBriefRow = {
  id: string;
  user_id: string;
  encrypted_payload: string;
  encryption_nonce: string;
  encryption_auth_tag: string;
  encryption_key_version: number;
  created_at: string;
  updated_at: string;
};

function toPayload(originalRequest: string, analysis: BriefAnalysis, historyConversationId?: string): BriefPayload {
  return briefPayloadSchema.parse({
    ...analysis,
    originalRequest,
    state: analysis.questions.length > 0 ? "Needs client input" : "Ready",
    ...(historyConversationId ? { historyConversationId } : {}),
  });
}

function aadForBrief(userId: string, briefId: string, keyVersion: number): string {
  return `brief-ready:brief:v1:${userId}:${briefId}:${keyVersion}`;
}

function throwDatabaseError(operation: string, error: { code?: string }) {
  console.error(`Supabase brief ${operation} failed with code:`, error.code ?? "unknown");
  throw new Error("The encrypted brief database request failed. Confirm migrations 001 and 002 are installed and try again.");
}

async function toBrief(database: SupabaseClient, row: EncryptedBriefRow): Promise<Brief> {
  const key = await getUserDataKey(database, row.user_id, row.encryption_key_version);
  const encrypted: EncryptedText = {
    ciphertext: row.encrypted_payload,
    nonce: row.encryption_nonce,
    authTag: row.encryption_auth_tag,
  };
  const payload = briefPayloadSchema.parse(
    decryptJson<BriefPayload>(encrypted, key.key, aadForBrief(row.user_id, row.id, row.encryption_key_version)),
  );
  return {
    ...payload,
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listBriefs(userId: string, accessToken: string): Promise<Brief[]> {
  const database = createUserDatabase(accessToken);
  const { data, error } = await database
    .from("briefs")
    .select("id,user_id,encrypted_payload,encryption_nonce,encryption_auth_tag,encryption_key_version,created_at,updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (error) throwDatabaseError("list", error);
  return Promise.all(((data ?? []) as EncryptedBriefRow[]).map((row) => toBrief(database, row)));
}

export async function getBrief(userId: string, accessToken: string, id: string): Promise<Brief | null> {
  const database = createUserDatabase(accessToken);
  const { data, error } = await database
    .from("briefs")
    .select("id,user_id,encrypted_payload,encryption_nonce,encryption_auth_tag,encryption_key_version,created_at,updated_at")
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (error) throwDatabaseError("read", error);
  return data ? toBrief(database, data as EncryptedBriefRow) : null;
}

export async function createBrief(
  userId: string,
  accessToken: string,
  originalRequest: string,
  analysis: BriefAnalysis,
  historyConversationId?: string,
): Promise<Brief> {
  const database = createUserDatabase(accessToken);
  const dataKey = await getUserDataKey(database, userId);
  const id = randomUUID();
  const payload = toPayload(originalRequest, analysis, historyConversationId);
  const encrypted = encryptJson(payload, dataKey.key, aadForBrief(userId, id, dataKey.version));

  const { data, error } = await database
    .from("briefs")
    .insert({
      id,
      user_id: userId,
      encrypted_payload: encrypted.ciphertext,
      encryption_nonce: encrypted.nonce,
      encryption_auth_tag: encrypted.authTag,
      encryption_key_version: dataKey.version,
    })
    .select("id,user_id,encrypted_payload,encryption_nonce,encryption_auth_tag,encryption_key_version,created_at,updated_at")
    .single();
  if (error) throwDatabaseError("create", error);
  return toBrief(database, data as EncryptedBriefRow);
}

export async function updateBrief(
  userId: string,
  accessToken: string,
  id: string,
  originalRequest: string,
  analysis: BriefAnalysis,
  historyConversationId?: string,
): Promise<Brief | null> {
  const database = createUserDatabase(accessToken);
  const existing = await database
    .from("briefs")
    .select("id,user_id")
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (existing.error) throwDatabaseError("read before update", existing.error);
  if (!existing.data) return null;

  const dataKey = await getUserDataKey(database, userId);
  const payload = toPayload(originalRequest, analysis, historyConversationId);
  const encrypted = encryptJson(payload, dataKey.key, aadForBrief(userId, id, dataKey.version));
  const { data, error } = await database
    .from("briefs")
    .update({
      encrypted_payload: encrypted.ciphertext,
      encryption_nonce: encrypted.nonce,
      encryption_auth_tag: encrypted.authTag,
      encryption_key_version: dataKey.version,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("id", id)
    .select("id,user_id,encrypted_payload,encryption_nonce,encryption_auth_tag,encryption_key_version,created_at,updated_at")
    .maybeSingle();
  if (error) throwDatabaseError("update", error);
  return data ? toBrief(database, data as EncryptedBriefRow) : null;
}

export async function deleteBrief(userId: string, accessToken: string, id: string): Promise<boolean> {
  const database = createUserDatabase(accessToken);
  const { data, error } = await database
    .from("briefs")
    .delete()
    .eq("user_id", userId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throwDatabaseError("delete", error);
  return Boolean(data);
}
