import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { unwrapUserDataKey, wrapUserDataKey, type EncryptedText } from "../services/encryptionService.js";

type UserKeyRow = {
  user_id: string;
  key_version: number;
  wrapping_key_version: string;
  wrapped_key_nonce: string;
  wrapped_key_ciphertext: string;
  wrapped_key_auth_tag: string;
};

function unwrapRow(row: UserKeyRow): Buffer {
  const wrapped: EncryptedText = {
    nonce: row.wrapped_key_nonce,
    ciphertext: row.wrapped_key_ciphertext,
    authTag: row.wrapped_key_auth_tag,
  };
  return unwrapUserDataKey(wrapped, row.user_id, row.key_version, row.wrapping_key_version);
}

async function readUserKey(
  database: SupabaseClient,
  userId: string,
  requestedVersion?: number,
): Promise<UserKeyRow | null> {
  const query = database
    .from("user_encryption_keys")
    .select("user_id,key_version,wrapping_key_version,wrapped_key_nonce,wrapped_key_ciphertext,wrapped_key_auth_tag")
    .eq("user_id", userId);
  const result = requestedVersion !== undefined
    ? await query.eq("key_version", requestedVersion).maybeSingle()
    : await query.order("key_version", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = result;
  if (error) {
    console.error("Could not read the signed-in user's encryption key:", error.code);
    throw new Error("The user's encryption key could not be loaded. Check that database migrations 002 and 003 are installed.");
  }
  return data as UserKeyRow | null;
}

export async function getUserDataKey(
  database: SupabaseClient,
  userId: string,
  requestedVersion?: number,
): Promise<{ key: Buffer; version: number }> {
  const existing = await readUserKey(database, userId, requestedVersion);
  if (existing) return { key: unwrapRow(existing), version: existing.key_version };

  if (requestedVersion !== undefined) {
    throw new Error(`The user's encryption key version ${requestedVersion} is missing.`);
  }

  const key = randomBytes(32);
  const version = 1;
  const wrapped = wrapUserDataKey(key, userId, version);
  const { error } = await database.from("user_encryption_keys").insert({
    user_id: userId,
    key_version: version,
    wrapping_key_version: wrapped.wrappingKeyVersion,
    wrapped_key_nonce: wrapped.nonce,
    wrapped_key_ciphertext: wrapped.ciphertext,
    wrapped_key_auth_tag: wrapped.authTag,
  });

  if (error) {
    // Another request may have initialized this user's key at the same time.
    const createdByAnotherRequest = await readUserKey(database, userId);
    if (createdByAnotherRequest) {
      return { key: unwrapRow(createdByAnotherRequest), version: createdByAnotherRequest.key_version };
    }
    console.error("Could not create the signed-in user's encryption key:", error.code);
    throw new Error("The user's encryption key could not be created. Check the encryption migration and database permissions.");
  }

  return { key, version };
}
