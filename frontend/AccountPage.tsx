import { Link, useOutletContext } from "react-router-dom";
import type { User } from "@supabase/supabase-js";

type AccountContext = { user: User };

function dateLabel(value?: string) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not available"
    : new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(date);
}

export default function AccountPage() {
  const { user } = useOutletContext<AccountContext>();
  const provider = typeof user.app_metadata.provider === "string" ? user.app_metadata.provider : "email";

  return (
    <div className="relative z-10 mx-auto max-w-4xl">
      <header className="mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700">Your workspace</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Account details</h1>
        <p className="mt-2 text-sm text-slate-600">Review the sign-in and profile information attached to your account.</p>
      </header>

      <section className="rounded-3xl border border-white/80 bg-white/90 p-6 shadow-xl shadow-indigo-950/10 backdrop-blur-2xl sm:p-8">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-linear-to-br from-violet-600 to-sky-500 text-xl font-bold text-white shadow-lg shadow-violet-500/20" aria-hidden="true">{(user.email?.[0] ?? "A").toUpperCase()}</div>
          <div className="min-w-0"><h2 className="truncate text-lg font-semibold text-ink">{typeof user.user_metadata.full_name === "string" ? user.user_metadata.full_name : "BriefReady account"}</h2><p className="truncate text-sm text-slate-600">{user.email ?? "No email on this account"}</p></div>
        </div>

        <dl className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="rounded-2xl bg-violet-50/80 p-4"><dt className="text-xs font-bold uppercase tracking-[0.12em] text-violet-700">Email address</dt><dd className="mt-2 break-all text-sm font-medium text-ink">{user.email ?? "Not available"}</dd></div>
          <div className="rounded-2xl bg-sky-50/80 p-4"><dt className="text-xs font-bold uppercase tracking-[0.12em] text-sky-800">Sign-in method</dt><dd className="mt-2 text-sm font-medium capitalize text-ink">{provider}</dd></div>
          <div className="rounded-2xl bg-slate-50 p-4"><dt className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Account created</dt><dd className="mt-2 text-sm font-medium text-ink">{dateLabel(user.created_at)}</dd></div>
          <div className="rounded-2xl bg-slate-50 p-4"><dt className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Email verification</dt><dd className="mt-2 text-sm font-medium text-ink">{user.email_confirmed_at ? `Verified ${dateLabel(user.email_confirmed_at)}` : "Not verified"}</dd></div>
        </dl>

        <div className="mt-6 rounded-2xl border border-slate-200 p-5">
          <h2 className="font-semibold text-ink">Security and privacy</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Your password is managed by Supabase and is never shown on this page. Briefs and analysis history are private to your signed-in account.</p>
          <Link to="/password-reset" className="mt-4 inline-flex rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-violet-700 hover:bg-violet-50">Reset password</Link>
        </div>
      </section>
    </div>
  );
}
