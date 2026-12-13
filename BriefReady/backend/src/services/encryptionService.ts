import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { env } from "../config/env.js";

const NONCE_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const KEY_BYTES = 32;

export type EncryptedText = {
  ciphertext: string;
  nonce: string;
  authTag: string;
};

export type WrappedDataKey = EncryptedText & {
  wrappingKeyVersion: string;
};

export function toPostgresBytea(value: Buffer): string {
  return `\\x${value.toString("hex")}`;
}

export function fromPostgresBytea(value: string | Uint8Array): Buffer {
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (!value.startsWith("\\x") || value.length % 2 !== 0) {
    throw new Error("The database returned an invalid encrypted byte value.");
  }
  return Buffer.from(value.slice(2), "hex");
}

function assertDataKey(key: Buffer): void {
  if (key.length !== KEY_BYTES) throw new Error("A user data key must be exactly 32 bytes.");
}

function encryptBytes(plaintext: Buffer, key: Buffer, aad: string): EncryptedText {
  assertDataKey(key);
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return {
    ciphertext: toPostgresBytea(ciphertext),
    nonce: toPostgresBytea(nonce),
    authTag: toPostgresBytea(cipher.getAuthTag()),
  };
}

function decryptBytes(value: EncryptedText, key: Buffer, aad: string): Buffer {
  assertDataKey(key);
  const nonce = fromPostgresBytea(value.nonce);
  const authTag = fromPostgresBytea(value.authTag);
  if (nonce.length !== NONCE_BYTES || authTag.length !== AUTH_TAG_BYTES) {
    throw new Error("The encrypted value has an invalid nonce or authentication tag.");
  }
  const decipher = createDecipheriv("aes-256-gcm", key, nonce);
  decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(fromPostgresBytea(value.ciphertext)), decipher.final()]);
}

export function encryptText(value: string, key: Buffer, aad: string): EncryptedText {
  return encryptBytes(Buffer.from(value, "utf8"), key, aad);
}

export function decryptText(value: EncryptedText, key: Buffer, aad: string): string {
  return decryptBytes(value, key, aad).toString("utf8");
}

export function encryptJson(value: unknown, key: Buffer, aad: string): EncryptedText {
  return encryptText(JSON.stringify(value), key, aad);
}

export function decryptJson<T>(value: EncryptedText, key: Buffer, aad: string): T {
  return JSON.parse(decryptText(value, key, aad)) as T;
}

export function wrapUserDataKey(dataKey: Buffer, userId: string, keyVersion: number): WrappedDataKey {
  assertDataKey(dataKey);
  const wrappingKeyVersion = env.DATA_ENCRYPTION_ACTIVE_KEY_VERSION;
  const encodedKey = env.DATA_ENCRYPTION_MASTER_KEYS[wrappingKeyVersion];
  if (!encodedKey) throw new Error(`The active wrapping key version '${wrappingKeyVersion}' is not configured.`);
  const wrappingKey = Buffer.from(encodedKey, "base64");
  if (wrappingKey.length !== KEY_BYTES) throw new Error("The active wrapping key is not 32 bytes.");
  const aad = `brief-ready:dek:v1:${userId}:${keyVersion}:${wrappingKeyVersion}`;
  return { ...encryptBytes(dataKey, wrappingKey, aad), wrappingKeyVersion };
}

export function unwrapUserDataKey(
  wrapped: EncryptedText,
  userId: string,
  keyVersion: number,
  wrappingKeyVersion: string,
): Buffer {
  const encodedKey = env.DATA_ENCRYPTION_MASTER_KEYS[wrappingKeyVersion];
  if (!encodedKey) throw new Error(`The required wrapping key version '${wrappingKeyVersion}' is not configured.`);
  const wrappingKey = Buffer.from(encodedKey, "base64");
  if (wrappingKey.length !== KEY_BYTES) throw new Error("A configured wrapping key is not 32 bytes.");
  const aad = `brief-ready:dek:v1:${userId}:${keyVersion}:${wrappingKeyVersion}`;
  const dataKey = decryptBytes(wrapped, wrappingKey, aad);
  assertDataKey(dataKey);
  return dataKey;
}
