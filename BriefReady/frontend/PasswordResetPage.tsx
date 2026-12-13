import { useEffect, useState, type SubmitEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { hasPendingPasswordRecovery, isSupabaseConfigured, setPendingPasswordRecovery, supabase } from "./supabase";
import LiveWorkspaceBackground from "./LiveWorkspaceBackground";

type Mode = "request" | "update" | "complete";

export default function PasswordResetPage() {
  const [mode, setMode] = useState<Mode>("request");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    const queryParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const tokenHash = queryParams.get("token_hash");
    const isRecoveryLink =
      queryParams.get("type") === "recovery" ||
      queryParams.has("code") ||
      hashParams.get("type") === "recovery" ||
      hasPendingPasswordRecovery();

    if (isRecoveryLink) setMode("update");

    const linkError = queryParams.get("error_description") || hashParams.get("error_description");
    if (linkError) setError(linkError);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setPendingPasswordRecovery(true);
        setMode("update");
      }
    });

    if (tokenHash && queryParams.get("type") === "recovery") {
      void supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" }).then(({ error: verifyError }) => {
        if (!active) return;
        if (verifyError) {
          setError("This reset link is invalid or expired. Request a new reset link and try again.");
          return;
        }
        setPendingPasswordRecovery(true);
        setMode("update");
        window.history.replaceState({}, document.title, window.location.pathname);
      }).catch(() => {
        if (active) setError("This reset link is invalid or expired. Request a new reset link and try again.");
      });
    } else if (isRecoveryLink) {
      // getSession waits for Supabase's automatic PKCE/token exchange to finish.
      void supabase.auth.getSession().then(({ data, error: sessionError }) => {
        if (!active) return;
        if (sessionError || !data.session) {
          setError("This reset link is invalid or expired. Request a new reset link and try again.");
        }
      }).catch(() => {
        if (active) setError("This reset link is invalid or expired. Request a new reset link and try again.");
      });
    }

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function requestReset(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!isSupabaseConfigured || !supabase) {
      setError("Add your Supabase URL and public publishable key to frontend/.env, then restart the frontend.");
      return;
    }

    setBusy(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/password-reset`,
      });
      if (resetError) throw resetError;
      setMessage("If an account uses that email, a password reset link will arrive shortly.");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t send a reset link. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function updatePassword(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!supabase) {
      setError("Supabase is not configured. Check frontend/.env and restart the frontend.");
      return;
    }
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setPendingPasswordRecovery(false);
      setPassword("");
      setConfirmPassword("");
      setMode("complete");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t update your password. Request a fresh reset link and try again.");
    } finally {
      setBusy(false);
    }
  }

  const isUpdating = mode === "update";
  const isComplete = mode === "complete";

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-x-hidden px-4 py-8 text-ink">
      <LiveWorkspaceBackground />
      <section className="relative z-10 my-auto w-full max-w-md rounded-3xl border border-white/80 bg-white/90 p-6 shadow-xl shadow-indigo-950/10 backdrop-blur-2xl sm:p-9">
        <Link to="/login" className="text-sm font-semibold text-moss hover:underline">← Back to login</Link>
        <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-moss">Account access</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          {isComplete ? "Password updated" : isUpdating ? "Choose a new password" : "Reset your password"}
        </h1>

        {isComplete ? (
          <div>
            <p className="mt-3 text-sm leading-6 text-slate-500">Your password has been changed. You can continue to your workspace.</p>
            <button type="button" onClick={() => navigate("/dashboard", { replace: true })} className="briefready-primary-action mt-7 px-4 py-3 text-sm">Continue to Brief Ready</button>
          </div>
        ) : isUpdating ? (
          <form onSubmit={(event) => void updatePassword(event)} className="mt-3 space-y-5">
            <p className="text-sm leading-6 text-slate-500">Choose a new password for your account.</p>
            <label className="block text-sm font-medium">New password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-moss focus:ring-4 focus:ring-moss/10" /></label>
            <label className="block text-sm font-medium">Confirm new password<input required minLength={8} type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-moss focus:ring-4 focus:ring-moss/10" /></label>
            {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
            <button type="submit" disabled={busy} className="briefready-primary-action px-4 py-3 text-sm">{busy ? "Updating…" : "Update password"}</button>
          </form>
        ) : (
          <form onSubmit={(event) => void requestReset(event)} className="mt-3 space-y-5">
            <p className="text-sm leading-6 text-slate-500">Enter the email address for your account. We’ll send a reset link if it matches an account.</p>
            <label className="block text-sm font-medium">Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-moss focus:ring-4 focus:ring-moss/10" /></label>
            {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
            {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}
            <button type="submit" disabled={busy} className="briefready-primary-action px-4 py-3 text-sm">{busy ? "Sending…" : "Send reset link"}</button>
          </form>
        )}
      </section>
    </main>
  );
}
