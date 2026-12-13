import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptText, encryptText, type EncryptedText } from "../services/encryptionService.js";
import { createUserDatabase } from "../services/userDatabase.js";
import type { ChatMessage, Conversation, SendMessageResult } from "../types/chat.js";
import { getUserDataKey } from "./userKeyRepository.js";

type ConversationRow = {
  id: string;
  user_id: string;
  encryption_key_version: number;
  title_ciphertext: string;
  title_nonce: string;
  title_auth_tag: string;
  created_at: string;
  updated_at: string;
};

type MessageRow = {
  id: string;
  conversation_id: string;
  user_id: string;
  encryption_key_version: number;
  role: "user" | "assistant";
  content_ciphertext: string;
  content_nonce: string;
  content_auth_tag: string;
  created_at: string;
};

function titleAad(row: Pick<ConversationRow, "id" | "user_id" | "encryption_key_version">): string {
  return `brief-ready:conversation-title:v1:${row.user_id}:${row.id}:${row.encryption_key_version}`;
}

function messageAad(row: Pick<MessageRow, "id" | "conversation_id" | "user_id" | "encryption_key_version">): string {
  return `brief-ready:chat-message:v1:${row.user_id}:${row.conversation_id}:${row.id}:${row.encryption_key_version}`;
}

function encryptedValue(ciphertext: string, nonce: string, authTag: string): EncryptedText {
  return { ciphertext, nonce, authTag };
}

function throwDatabaseError(operation: string, error: { code?: string }) {
  console.error(`Supabase chat ${operation} failed with code:`, error.code ?? "unknown");
  throw new Error("The encrypted chat database request failed. Confirm migrations 002 and 003 are installed.");
}

function mapMessage(database: SupabaseClient, row: MessageRow): Promise<ChatMessage> {
  return getUserDataKey(database, row.user_id, row.encryption_key_version).then(({ key }) => ({
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role,
    content: decryptText(
      encryptedValue(row.content_ciphertext, row.content_nonce, row.content_auth_tag),
      key,
      messageAad(row),
    ),
    createdAt: row.created_at,
  }));
}

async function getConversationRow(database: SupabaseClient, userId: string, id: string): Promise<ConversationRow | null> {
  const { data, error } = await database
    .from("conversations")
    .select("id,user_id,encryption_key_version,title_ciphertext,title_nonce,title_auth_tag,created_at,updated_at")
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (error) throwDatabaseError("read conversation", error);
  return data as ConversationRow | null;
}

async function mapConversation(database: SupabaseClient, row: ConversationRow): Promise<Conversation> {
  const { key } = await getUserDataKey(database, row.user_id, row.encryption_key_version);
  const title = decryptText(
    encryptedValue(row.title_ciphertext, row.title_nonce, row.title_auth_tag),
    key,
    titleAad(row),
  );
  return { id: row.id, title, createdAt: row.created_at, updatedAt: row.updated_at };
}

export async function listConversations(userId: string, accessToken: string): Promise<Conversation[]> {
  const database = createUserDatabase(accessToken);
  const { data, error } = await database
    .from("conversations")
    .select("id,user_id,encryption_key_version,title_ciphertext,title_nonce,title_auth_tag,created_at,updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (error) throwDatabaseError("list conversations", error);
  return Promise.all(((data ?? []) as ConversationRow[]).map((row) => mapConversation(database, row)));
}

export async function createConversation(userId: string, accessToken: string): Promise<Conversation> {
  const database = createUserDatabase(accessToken);
  const id = randomUUID();
  const { key, version } = await getUserDataKey(database, userId);
  const rowBase = { id, user_id: userId, encryption_key_version: version };
  const encryptedTitle = encryptText("New conversation", key, titleAad(rowBase));
  const { data, error } = await database
    .from("conversations")
    .insert({
      ...rowBase,
      title_ciphertext: encryptedTitle.ciphertext,
      title_nonce: encryptedTitle.nonce,
      title_auth_tag: encryptedTitle.authTag,
    })
    .select("id,user_id,encryption_key_version,title_ciphertext,title_nonce,title_auth_tag,created_at,updated_at")
    .single();
  if (error) throwDatabaseError("create conversation", error);
  return mapConversation(database, data as ConversationRow);
}

export async function getConversation(userId: string, accessToken: string, id: string): Promise<Conversation | null> {
  const database = createUserDatabase(accessToken);
  const row = await getConversationRow(database, userId, id);
  return row ? mapConversation(database, row) : null;
}

export async function listMessages(userId: string, accessToken: string, conversationId: string): Promise<ChatMessage[] | null> {
  const database = createUserDatabase(accessToken);
  const conversation = await getConversationRow(database, userId, conversationId);
  if (!conversation) return null;

  const { data, error } = await database
    .from("chat_messages")
    .select("id,conversation_id,user_id,encryption_key_version,role,content_ciphertext,content_nonce,content_auth_tag,created_at")
    .eq("user_id", userId)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(100);
  if (error) throwDatabaseError("list messages", error);
  return Promise.all(((data ?? []) as MessageRow[]).map((row) => mapMessage(database, row)));
}

export async function saveExchange(
  userId: string,
  accessToken: string,
  conversationId: string,
  userContent: string,
  assistantContent: string,
  newTitle?: string,
): Promise<SendMessageResult | null> {
  const database = createUserDatabase(accessToken);
  const conversation = await getConversationRow(database, userId, conversationId);
  if (!conversation) return null;
  const { key, version } = await getUserDataKey(database, userId, conversation.encryption_key_version);
  const now = new Date().toISOString();
  const userMessageId = randomUUID();
  const assistantMessageId = randomUUID();
  const userBase = { id: userMessageId, conversation_id: conversationId, user_id: userId, encryption_key_version: version };
  const assistantBase = { id: assistantMessageId, conversation_id: conversationId, user_id: userId, encryption_key_version: version };
  const encryptedUserMessage = encryptText(userContent, key, messageAad(userBase));
  const encryptedAssistantMessage = encryptText(assistantContent, key, messageAad(assistantBase));

  const { error: insertError } = await database.from("chat_messages").insert([
    {
      ...userBase,
      role: "user",
      content_ciphertext: encryptedUserMessage.ciphertext,
      content_nonce: encryptedUserMessage.nonce,
      content_auth_tag: encryptedUserMessage.authTag,
      created_at: now,
    },
    {
      ...assistantBase,
      role: "assistant",
      content_ciphertext: encryptedAssistantMessage.ciphertext,
      content_nonce: encryptedAssistantMessage.nonce,
      content_auth_tag: encryptedAssistantMessage.authTag,
      created_at: now,
    },
  ]);
  if (insertError) throwDatabaseError("save messages", insertError);

  const conversationUpdate: Record<string, unknown> = { updated_at: now };
  if (newTitle) {
    const encryptedTitle = encryptText(newTitle, key, titleAad(conversation));
    conversationUpdate.title_ciphertext = encryptedTitle.ciphertext;
    conversationUpdate.title_nonce = encryptedTitle.nonce;
    conversationUpdate.title_auth_tag = encryptedTitle.authTag;
  }

  const { error: updateError } = await database
    .from("conversations")
    .update(conversationUpdate)
    .eq("user_id", userId)
    .eq("id", conversationId);
  if (updateError) throwDatabaseError("update conversation", updateError);

  return {
    userMessage: { id: userMessageId, conversationId, role: "user", content: userContent, createdAt: now },
    assistantMessage: { id: assistantMessageId, conversationId, role: "assistant", content: assistantContent, createdAt: now },
  };
}

export async function deleteConversation(userId: string, accessToken: string, id: string): Promise<boolean> {
  const database = createUserDatabase(accessToken);
  const { data, error } = await database
    .from("conversations")
    .delete()
    .eq("user_id", userId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throwDatabaseError("delete conversation", error);
  return Boolean(data);
}
