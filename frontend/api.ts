import type { Brief, BriefAnalysis } from "./brief";
import { supabase } from "./supabase";

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api").replace(/\/+$/, "");

type ApiErrorPayload = { error?: string; message?: string };

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error("Couldn’t verify your sign-in. Please log in again.");
    if (data.session?.access_token) {
      headers.set("Authorization", `Bearer ${data.session.access_token}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, { ...init, headers });
  } catch {
    throw new Error("Couldn’t reach the brief service. Check that the backend is running and try again.");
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
    const details = payload as ApiErrorPayload;
    throw new Error(details.error || details.message || `The request failed (${response.status}). Please try again.`);
  }

  return payload as T;
}

export async function listBriefs(): Promise<Brief[]> {
  const payload = await request<{ briefs: Brief[] }>("/briefs");
  return payload.briefs;
}

export async function getBrief(id: string): Promise<Brief> {
  const payload = await request<{ brief: Brief }>(`/briefs/${encodeURIComponent(id)}`);
  return payload.brief;
}

export async function createBrief(originalRequest: string): Promise<Brief> {
  const payload = await request<{ brief: Brief }>("/briefs", {
    method: "POST",
    body: JSON.stringify({ originalRequest }),
  });
  return payload.brief;
}

export async function analyzeBrief(originalRequest: string): Promise<{ analysis: BriefAnalysis; conversationId: string }> {
  return request<{ analysis: BriefAnalysis; conversationId: string }>("/briefs/analyze", {
    method: "POST",
    body: JSON.stringify({ originalRequest }),
  });
}

export async function saveAnalyzedBrief(originalRequest: string, analysis: BriefAnalysis, conversationId: string): Promise<Brief> {
  const payload = await request<{ brief: Brief }>("/briefs/save", {
    method: "POST",
    body: JSON.stringify({ originalRequest, analysis, conversationId }),
  });
  return payload.brief;
}

export async function updateBrief(id: string, originalRequest: string, conversationId?: string): Promise<Brief> {
  const payload = await request<{ brief: Brief }>(`/briefs/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ originalRequest, conversationId }),
  });
  return payload.brief;
}

export async function deleteBrief(id: string): Promise<void> {
  await request<{ success: boolean }>(`/briefs/${encodeURIComponent(id)}`, { method: "DELETE" });
}
