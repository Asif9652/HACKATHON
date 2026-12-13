import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { BrowserRouter, Link, NavLink, Navigate, Outlet, Route, Routes, useNavigate } from "react-router-dom";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import LiveWorkspaceBackground from "./LiveWorkspaceBackground";

const DashboardPage = lazy(() => import("./DashboardPage"));
const NewBriefPage = lazy(() => import("./NewBriefPage"));
const BriefDetailPage = lazy(() => import("./BriefDetailPage"));
const LoginPage = lazy(() => import("./LoginPage"));
const ChatPage = lazy(() => import("./ChatPage"));
const WorkspacePage = lazy(() => import("./WorkspacePage"));
const PasswordResetPage = lazy(() => import("./PasswordResetPage"));
const AccountPage = lazy(() => import("./AccountPage"));

function FullPageLoading() {
  return <main className="grid min-h-screen place-items-center text-sm text-slate-500"><span className="inline-flex items-center gap-3"><span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-moss" />Restoring your session…</span></main>;
}

function AppLayout({ user }: { user: User }) {
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError("");
    try {
      if (!supabase) throw new Error("Sign-out is unavailable because Supabase is not configured.");
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      navigate("/login", { replace: true });
    } catch {
      setSignOutError("We couldn’t sign you out. Check your connection and try again.");
    } finally {
      setSigningOut(false);
    }
  }

  const linkClass = ({ isActive }: { isActive: boolean }) => `rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? "bg-[#eff2ec] text-ink" : "text-slate-500 hover:bg-slate-50 hover:text-ink"}`;

  return (
    <div className="relative isolate min-h-screen bg-paper text-ink md:flex">
      <LiveWorkspaceBackground />
      <aside className="relative z-10 flex w-full flex-col border-b border-black/5 bg-white/90 px-5 py-4 backdrop-blur-xl md:fixed md:inset-y-0 md:w-64 md:border-b-0 md:border-r md:px-6 md:py-7">
        <Link to="/dashboard" className="flex items-center gap-3 text-lg font-bold tracking-tight"><span className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-sm text-lime">b.</span><span>brief ready</span></Link>
        <p className="mt-10 hidden text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 md:block">Workspace</p>
        <nav className="mt-4 flex gap-2 md:flex-col" aria-label="Main navigation">
          <NavLink to="/chat" end className={linkClass}><span className="mr-3" aria-hidden="true">＋</span>New analysis</NavLink>
          <NavLink to="/dashboard" className={linkClass}><span className="mr-3" aria-hidden="true">▦</span>Saved briefs</NavLink>
          <NavLink to="/history" className={linkClass}><span className="mr-3" aria-hidden="true">◷</span>Chat history</NavLink>
        </nav>
        <div className="mt-auto hidden rounded-2xl bg-[#f3f5ef] p-4 md:block"><div className="mb-3 grid h-8 w-8 place-items-center rounded-lg bg-lime text-sm">✳</div><p className="text-sm font-semibold">Clear briefs, calmer work.</p><p className="mt-1 text-xs leading-5 text-slate-500">Turn the first ask into a shared plan.</p></div>
        <div className="mt-auto hidden border-t border-black/5 pt-5 md:block">
          <p className="truncate text-sm font-semibold">{user.email || "Your workspace"}</p><p className="text-xs text-slate-500">Signed in</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <NavLink to="/account" className={({ isActive }) => `rounded-xl border px-3 py-2.5 text-center text-xs font-semibold transition ${isActive ? "border-violet-200 bg-violet-50 text-violet-800" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>Account details</NavLink>
            <button type="button" onClick={() => void signOut()} disabled={signingOut} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"><span aria-hidden="true">↪ </span>{signingOut ? "Signing out…" : "Sign out"}</button>
          </div>
          {signOutError && <p role="alert" className="mt-2 text-xs leading-5 text-rose-700">{signOutError}</p>}
        </div>
        <div className="mt-4 border-t border-black/5 pt-4 md:hidden">
          <p className="truncate text-sm font-semibold">{user.email || "Your workspace"}</p><p className="text-xs text-slate-500">Signed in</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <NavLink to="/account" className={({ isActive }) => `rounded-xl border px-3 py-2.5 text-center text-xs font-semibold transition ${isActive ? "border-violet-200 bg-violet-50 text-violet-800" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>Account details</NavLink>
            <button type="button" onClick={() => void signOut()} disabled={signingOut} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"><span aria-hidden="true">↪ </span>{signingOut ? "Signing out…" : "Sign out"}</button>
          </div>
          {signOutError && <p role="alert" className="mt-2 text-xs leading-5 text-rose-700">{signOutError}</p>}
        </div>
      </aside>
      <main className="relative z-10 min-w-0 flex-1 px-4 py-7 sm:px-7 md:ml-64 md:px-10 md:py-10 lg:px-14"><div className="mx-auto w-full max-w-screen-2xl"><Outlet context={{ user }} /></div></main>
    </div>
  );
}

function ProtectedLayout({ session }: { session: Session | null }) {
  if (!session) return <Navigate to="/login" replace />;
  return <AppLayout user={session.user} />;
}

function LoginRedirect({ session, children }: { session: Session | null; children: ReactNode }) {
  return session ? <Navigate to="/chat" replace /> : children;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session);
        setAuthReady(true);
      }
    }).catch(() => {
      if (active) setAuthReady(true);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (!authReady) return <FullPageLoading />;

  return (
    <BrowserRouter>
      <Suspense fallback={<FullPageLoading />}>
        <Routes>
          <Route path="/login" element={<LoginRedirect session={session}><LoginPage /></LoginRedirect>} />
          <Route path="/password-reset" element={<PasswordResetPage />} />
          <Route element={<ProtectedLayout session={session} />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/briefs/new" element={<NewBriefPage />} />
            <Route path="/briefs/:id" element={<BriefDetailPage />} />
            <Route path="/chat" element={<WorkspacePage />} />
            <Route path="/history" element={<ChatPage />} />
            <Route path="/account" element={<AccountPage />} />
          </Route>
          <Route path="/" element={<Navigate to={session ? "/chat" : "/login"} replace />} />
          <Route path="*" element={<Navigate to={session ? "/chat" : "/login"} replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
