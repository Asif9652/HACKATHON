import { createClient } from "@supabase/supabase-js";

const REMEMBER_SESSION_KEY = "briefready:remember-session";

function getAuthStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(REMEMBER_SESSION_KEY) === "false"
      ? window.sessionStorage
      : window.localStorage;
  } catch {
    return null;
  }
}

const authStorage = {
  getItem(key: string): string | null {
    return getAuthStorage()?.getItem(key) ?? null;
  },
  setItem(key: string, value: string): void {
    try {
      getAuthStorage()?.setItem(key, value);
    } catch {
      // The auth client will show a sign-in error if browser storage is blocked.
    }
  },
  removeItem(key: string): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    } catch {
      // The auth client will show a sign-in error if browser storage is blocked.
    }
  },
};

export function setRememberSession(remember: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REMEMBER_SESSION_KEY, String(remember));
  } catch {
    // Keep the default browser storage behavior if preferences cannot be saved.
  }
}

const projectUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? "";
const publicKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
  "";

function isValidProjectUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname));
  } catch {
    return false;
  }
}

export const isSupabaseConfigured =
  isValidProjectUrl(projectUrl) &&
  !projectUrl.includes("your-project-ref") &&
  publicKey.length > 20 &&
  !publicKey.includes("your-supabase-");

export const supabase = isSupabaseConfigured
  ? createClient(projectUrl, publicKey, {
      auth: {
        storage: authStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

const PASSWORD_RECOVERY_PENDING_KEY = "briefready:password-recovery-pending";

export function hasPendingPasswordRecovery(): boolean {
  try {
    return typeof window !== "undefined" && window.sessionStorage.getItem(PASSWORD_RECOVERY_PENDING_KEY) === "true";
  } catch {
    return false;
  }
}

export function setPendingPasswordRecovery(pending: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (pending) window.sessionStorage.setItem(PASSWORD_RECOVERY_PENDING_KEY, "true");
    else window.sessionStorage.removeItem(PASSWORD_RECOVERY_PENDING_KEY);
  } catch {
    // The recovery screen still detects the token in the callback URL.
  }
}

// Capture this event as soon as the shared Supabase client initializes. The
// recovery event can arrive before the lazy-loaded reset page mounts.
if (supabase) {
  supabase.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") setPendingPasswordRecovery(true);
  });
}
