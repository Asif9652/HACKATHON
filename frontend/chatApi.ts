import type { ChatMessage, Conversation, SendMessageResult } from "./chat";
import { supabase } from "./supabase";

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api").replace(/\/+$/, "");

type ApiError = { error?: string; message?: string };

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!supabase) {
    throw new Error("Add your Supabase URL and publishable key to frontend/.env, then restart the frontend.");
  }

  const { data, error } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;
  if (error || !accessToken) {
    throw new Error("Sign in again to open your chat history.");
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, { ...init, headers });
  } catch {
    throw new Error("Couldn’t reach the chat service. Check that the backend is running and try again.");
  }

  const responseText = await response.text();
  let payload: unknown = {};
  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      payload = { message: responseText };
    }
  }

  if (!response.ok) {
    const details = payload as ApiError;
    throw new Error(details.error || details.message || `Chat request failed (${response.status}). Please try again.`);
  }

  return payload as T;
}

export async function listConversations(): Promise<Conversation[]> {
  const payload = await request<{ conversations: Conversation[] }>("/conversations");
  return payload.conversations;
}

export async function createConversation(): Promise<Conversation> {
  const payload = await request<{ conversation: Conversation }>("/conversations", {
    method: "POST",
    body: JSON.stringify({}),
  });
  return payload.conversation;
}

export async function listMessages(conversationId: string): Promise<ChatMessage[]> {
  const payload = await request<{ messages: ChatMessage[] }>(
    `/conversations/${encodeURIComponent(conversationId)}/messages`,
  );
  return payload.messages;
}

export async function sendMessage(conversationId: string, content: string): Promise<SendMessageResult> {
  return request<SendMessageResult>(`/conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

export async function deleteConversation(conversationId: string): Promise<void> {
  await request<{ success: boolean }>(`/conversations/${encodeURIComponent(conversationId)}`, {
    method: "DELETE",
  });
}
