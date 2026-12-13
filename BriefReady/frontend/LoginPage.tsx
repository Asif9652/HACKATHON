import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { isSupabaseConfigured, setRememberSession, supabase } from "./supabase";

type AccountMode = "login" | "signup";
type EmailMode = "password" | "otp";

function getRememberPreference(): boolean {
  try {
    return window.localStorage.getItem("briefready:remember-session") !== "false";
  } catch {
    return true;
  }
}

function maskEmail(value: string): string {
  const [localPart, domain] = value.split("@");
  if (!localPart || !domain) return value;
  return `${localPart.slice(0, 1)}${"•".repeat(Math.max(3, localPart.length - 1))}@${domain}`;
}

function friendlyAuthError(problem: unknown): string {
  const raw = problem instanceof Error ? problem.message : "";
  const lower = raw.toLowerCase();
  if (raw.startsWith("Add your Supabase") || raw.startsWith("Enter ") || raw.startsWith("Your passwords") || raw.startsWith("Please agree")) return raw;
  if (lower.includes("invalid login credentials")) return "Email or password is incorrect. Check your details and try again.";
  if (lower.includes("email not confirmed")) return "Please confirm your email using the link we sent, then sign in.";
  if (lower.includes("password should be at least") || lower.includes("password must")) return "Choose a stronger password and try again.";
  if (lower.includes("rate limit") || lower.includes("too many requests")) return "Too many attempts. Wait a little, then try again.";
  if (lower.includes("provider is not enabled") || lower.includes("unsupported provider")) return "Email sign-in is not enabled in your Supabase project yet.";
  if (lower.includes("already registered") || lower.includes("already been registered")) return "An account may already exist for this address. Try signing in instead.";
  return "We couldn’t complete sign-in. Check your details and try again.";
}

function LiquidWaveBackground({ idPrefix, className }: { idPrefix: string; className: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 1200 900" preserveAspectRatio="xMidYMid slice" className={className}>
      <defs>
        <linearGradient id={`${idPrefix}-ice`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#9edbff" stopOpacity="0.12" />
          <stop offset="42%" stopColor="#5da8ff" stopOpacity="0.55" />
          <stop offset="72%" stopColor="#a879ff" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-lilac`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f0b8ff" stopOpacity="0.12" />
          <stop offset="52%" stopColor="#8d78ff" stopOpacity="0.44" />
          <stop offset="100%" stopColor="#6bdcff" stopOpacity="0.16" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-shine`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="50%" stopColor="#ffffff" stopOpacity="0.86" />
          <stop offset="100%" stopColor="#cde8ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path className="briefready-liquid-wave briefready-liquid-wave--one" fill={`url(#${idPrefix}-ice)`} d="M-120 250C70 105 230 125 390 250s300 170 470 25 270-135 390-20v85c-145-105-245-15-385 75-185 120-330 75-505-50S100 235-120 355z" />
      <path className="briefready-liquid-wave briefready-liquid-wave--two" fill={`url(#${idPrefix}-lilac)`} d="M-150 570c190-155 365-130 525-20s295 165 455 0 285-175 420-75v105c-155-90-260 20-415 115-190 115-345 65-505-25S90 550-150 690z" />
      <path className="briefready-liquid-wave briefready-liquid-wave--three" fill="none" stroke={`url(#${idPrefix}-shine)`} strokeWidth="3" d="M-70 315c195-160 320-105 485 20s285 145 450 5 245-145 355-70" />
      <path className="briefready-liquid-wave briefready-liquid-wave--three" fill="none" stroke={`url(#${idPrefix}-shine)`} strokeWidth="2" d="M-100 635c190-135 330-100 490 5s300 145 465-5 265-125 390-55" />
    </svg>
  );
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<AccountMode>("login");
  const [emailMode, setEmailMode] = useState<EmailMode>("password");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(getRememberPreference);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [otpSent, setOtpSent] = useState(false);
  const [destination, setDestination] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  function clearNotices() {
    setError("");
    setMessage("");
  }

  function resetOtp() {
    setOtpSent(false);
    setOtpDigits(["", "", "", "", "", ""]);
    setDestination("");
    setResendSeconds(0);
  }

  function changeMode(nextMode: AccountMode) {
    setMode(nextMode);
    if (nextMode === "signup") setEmailMode("password");
    resetOtp();
    clearNotices();
  }

  function requireSupabase(): NonNullable<typeof supabase> {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error("Add your Supabase project URL and public publishable key to frontend/.env, then restart the frontend.");
    }
    return supabase;
  }

  function currentEmail(): string {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) throw new Error("Enter your email address first.");
    return normalizedEmail;
  }

  async function sendEmailOtp(client: NonNullable<typeof supabase>, resend = false) {
    const address = currentEmail();
    const { error: authError } = await client.auth.signInWithOtp({
      email: address,
      options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/chat` },
    });
    if (authError) throw authError;

    setDestination(address);
    setOtpSent(true);
    setOtpDigits(["", "", "", "", "", ""]);
    setResendSeconds(30);
    setMessage(resend ? "A new verification code has been sent." : `We sent a verification code to ${maskEmail(address)}.`);
    window.setTimeout(() => otpRefs.current[0]?.focus(), 0);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearNotices();
    setBusy(true);
    try {
      const client = requireSupabase();
      setRememberSession(rememberMe);

      if (mode === "login" && emailMode === "otp") {
        if (!otpSent) {
          await sendEmailOtp(client);
          return;
        }

        const token = otpDigits.join("");
        if (!/^\d{6}$/.test(token)) throw new Error("Enter the complete six-digit verification code.");
        const { error: authError } = await client.auth.verifyOtp({
          email: destination || currentEmail(),
          token,
          type: "email",
        });
        if (authError) throw authError;
        navigate("/chat", { replace: true });
        return;
      }

      const normalizedEmail = currentEmail();
      if (mode === "login") {
        const { error: authError } = await client.auth.signInWithPassword({ email: normalizedEmail, password });
        if (authError) throw authError;
        navigate("/chat", { replace: true });
        return;
      }

      if (fullName.trim().length < 2) throw new Error("Enter your full name.");
      if (password !== confirmPassword) throw new Error("Your passwords do not match.");
      if (!acceptedTerms) throw new Error("Please agree to the Terms of Service and Privacy Policy to create an account.");

      const { data, error: authError } = await client.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/chat`,
          data: { display_name: fullName.trim(), accepted_terms_at: new Date().toISOString() },
        },
      });
      if (authError) throw authError;
      if (data.session) navigate("/chat", { replace: true });
      else setMessage("Your account was created. Check your email to verify it, then sign in.");
    } catch (problem) {
      setError(friendlyAuthError(problem));
    } finally {
      setBusy(false);
    }
  }

  function changeOtpDigit(index: number, value: string) {
    const pastedDigits = value.replace(/\D/g, "").slice(0, 6);
    if (pastedDigits.length > 1) {
      setOtpDigits(Array.from({ length: 6 }, (_, position) => pastedDigits[position] ?? ""));
      otpRefs.current[Math.min(pastedDigits.length, 5)]?.focus();
      return;
    }
    setOtpDigits((current) => current.map((item, position) => position === index ? pastedDigits : item));
    if (pastedDigits && index < 5) otpRefs.current[index + 1]?.focus();
  }

  function handleOtpKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) otpRefs.current[index - 1]?.focus();
    if (event.key === "ArrowLeft" && index > 0) otpRefs.current[index - 1]?.focus();
    if (event.key === "ArrowRight" && index < 5) otpRefs.current[index + 1]?.focus();
  }

  function pasteOtp(event: ClipboardEvent<HTMLDivElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    setOtpDigits(Array.from({ length: 6 }, (_, index) => pasted[index] ?? ""));
    otpRefs.current[Math.min(pasted.length, 5)]?.focus();
  }

  async function resendOtp() {
    if (resendSeconds > 0 || busy) return;
    clearNotices();
    setBusy(true);
    try {
      await sendEmailOtp(requireSupabase(), true);
    } catch (problem) {
      setError(friendlyAuthError(problem));
    } finally {
      setBusy(false);
    }
  }

  const heading = otpSent ? "Check your email" : mode === "signup" ? "Create your account" : "Welcome to BriefReady";

  return (
    <main className="grid min-h-screen bg-[#f6f6ff] lg:grid-cols-2">
      <section className="relative isolate flex min-h-90 flex-col justify-between overflow-hidden bg-[#101336] px-7 py-8 text-white sm:px-12 lg:min-h-screen lg:px-16 lg:py-12">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <div className="absolute inset-0 bg-linear-to-br from-[#263b87] via-[#151a4d] to-[#10112e]" />
          <div className="absolute -left-24 top-12 h-80 w-80 rounded-full bg-violet-500/30 blur-3xl" />
          <div className="absolute -right-20 top-[28%] h-96 w-96 rounded-full bg-sky-400/25 blur-3xl" />
          <LiquidWaveBackground idPrefix="login-intro" className="absolute inset-0 h-full w-full opacity-90" />
          <div className="briefready-floating-orb absolute left-[18%] top-[21%] h-9 w-9 rounded-full border border-white/55 bg-linear-to-br from-white/80 via-sky-200/50 to-violet-400/70 shadow-[inset_0_2px_8px_rgba(255,255,255,0.8),0_12px_32px_rgba(98,97,255,0.4)]" />
          <div className="briefready-floating-orb briefready-floating-orb--slow absolute right-[13%] top-[68%] h-14 w-14 rounded-full border border-white/45 bg-linear-to-br from-white/70 via-blue-300/40 to-fuchsia-400/60 shadow-[inset_0_2px_14px_rgba(255,255,255,0.8),0_18px_38px_rgba(62,122,255,0.35)]" />
          <div className="absolute -bottom-44 left-[18%] h-96 w-96 rounded-full border border-white/12 shadow-[0_0_100px_rgba(137,132,255,0.18)] transform-[rotateX(62deg)_rotateZ(-24deg)]" />
          <div className="absolute inset-0 opacity-[0.08] bg-[radial-gradient(rgba(255,255,255,0.7)_1px,transparent_1px)] bg-size-[34px_34px]" />
        </div>

        <Link to="/login" className="relative z-10 flex items-center gap-3 text-lg font-bold tracking-tight" aria-label="BriefReady home">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-linear-to-br from-violet-300 to-sky-300 text-lg text-[#1b1a4c] shadow-[0_8px_24px_rgba(125,132,255,0.38)]">b.</span>
          BriefReady
        </Link>

        <div className="relative z-10 my-12 flex flex-1 items-center lg:my-0">
          <div className="relative w-full perspective-[1400px]">
            <div aria-hidden="true" className="absolute inset-x-5 inset-y-3 rounded-4xl bg-violet-400/30 blur-2xl" />
            <div aria-hidden="true" className="absolute inset-0 translate-x-3 translate-y-4 rotate-[-4deg] rounded-4xl border border-sky-100/30 bg-[#344b9a]/45 shadow-[0_35px_80px_rgba(4,8,40,0.42)]" />
            <div aria-hidden="true" className="absolute inset-0 translate-x-1.5 translate-y-2 rotate-[2.5deg] rounded-4xl border border-white/20 bg-[#413b91]/40" />
            <div className="relative overflow-hidden rounded-4xl border border-white/35 bg-linear-to-br from-white/20 via-[#7fa7ff]/10 to-[#ce8cff]/16 p-7 shadow-[0_32px_90px_rgba(4,8,40,0.48),inset_0_1px_0_rgba(255,255,255,0.52)] backdrop-blur-2xl transition-transform duration-700 transform-[rotateY(-7deg)_rotateX(3deg)] hover:transform-[rotateY(-2deg)_rotateX(1deg)] sm:p-10">
              <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full border border-white/25 bg-linear-to-br from-sky-200/25 to-violet-300/10 shadow-[inset_0_0_45px_rgba(255,255,255,0.14)]" />
              <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 h-px w-2/3 bg-linear-to-r from-fuchsia-300 via-sky-300 to-transparent" />
              <p className="relative text-xs font-semibold uppercase tracking-[0.2em] text-[#dbe8ff]">A little more clarity</p>
              <h1 className="relative mt-5 max-w-xl text-4xl font-semibold leading-tight tracking-tight [text-shadow:0_3px_0_rgba(0,0,0,0.18),0_14px_30px_rgba(0,0,0,0.28)] sm:text-5xl lg:text-6xl">
                Good work starts with a <span className="bg-linear-to-r from-[#f39bff] via-[#b8a0ff] to-[#85dfff] bg-clip-text text-transparent">clear ask.</span>
              </h1>
              <div aria-hidden="true" className="relative mt-8 flex items-center gap-2">
                <span className="h-1.5 w-12 rounded-full bg-linear-to-r from-fuchsia-400 to-violet-300 shadow-[0_0_18px_rgba(209,128,255,0.78)]" />
                <span className="h-1.5 w-6 rounded-full bg-white/45" />
                <span className="h-1.5 w-3 rounded-full bg-white/25" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative isolate flex items-center justify-center overflow-hidden bg-linear-to-br from-[#f8f8ff] via-[#f1f1ff] to-[#f4fbff] px-5 py-8 sm:px-10 sm:py-10">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_78%_14%,rgba(125,144,255,0.27),transparent_42%),radial-gradient(ellipse_at_18%_88%,rgba(214,159,255,0.24),transparent_44%)]" />
          <LiquidWaveBackground idPrefix="login-form" className="absolute inset-0 h-full w-full opacity-40" />
          <div className="briefready-floating-orb absolute right-[13%] top-[12%] h-10 w-10 rounded-full border border-white/90 bg-linear-to-br from-white via-sky-200/65 to-violet-300/70 shadow-[inset_0_2px_10px_rgba(255,255,255,0.95),0_12px_30px_rgba(103,117,226,0.2)]" />
          <div className="briefready-floating-orb briefready-floating-orb--slow absolute bottom-[12%] right-[16%] h-16 w-16 rounded-full border border-white/80 bg-linear-to-br from-white/90 via-violet-200/60 to-sky-300/70 shadow-[inset_0_2px_14px_rgba(255,255,255,0.95),0_18px_42px_rgba(111,112,226,0.18)]" />
          <div className="absolute -right-6 top-[38%] h-28 w-24 rotate-12 rounded-2xl border border-white/80 bg-white/25 shadow-[0_18px_45px_rgba(93,108,197,0.13)] backdrop-blur-sm" />
        </div>

        <div className="relative z-10 w-full max-w-md rounded-4xl border border-white/80 bg-white/75 p-6 shadow-[0_28px_90px_rgba(71,78,153,0.16),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-2xl sm:p-8">
          {!otpSent && <div className="mb-6 grid grid-cols-2 rounded-2xl border border-white/90 bg-[#e9eaff]/70 p-1.5 shadow-inner" role="tablist" aria-label="Account action">
            <button type="button" role="tab" aria-selected={mode === "login"} onClick={() => changeMode("login")} className={`rounded-xl py-3 text-sm font-semibold transition ${mode === "login" ? "bg-white text-violet-800 shadow-[0_4px_18px_rgba(98,59,220,0.16)] ring-1 ring-violet-100" : "text-slate-500 hover:text-violet-700"}`}>Log in</button>
            <button type="button" role="tab" aria-selected={mode === "signup"} onClick={() => changeMode("signup")} className={`rounded-xl py-3 text-sm font-semibold transition ${mode === "signup" ? "bg-white text-violet-800 shadow-[0_4px_18px_rgba(98,59,220,0.16)] ring-1 ring-violet-100" : "text-slate-500 hover:text-violet-700"}`}>Create account</button>
          </div>}

          {mode === "login" && !otpSent && <div className="mb-5 flex gap-5 text-sm">
            <button type="button" onClick={() => { setEmailMode("password"); resetOtp(); clearNotices(); }} className={`font-semibold transition ${emailMode === "password" ? "text-violet-800" : "text-slate-400 hover:text-violet-700"}`}>Password</button>
            <button type="button" onClick={() => { setEmailMode("otp"); resetOtp(); clearNotices(); }} className={`font-semibold transition ${emailMode === "otp" ? "text-violet-800" : "text-slate-400 hover:text-violet-700"}`}>Email code</button>
          </div>}

          <h2 className="text-3xl font-semibold tracking-tight text-[#171936]">
            {heading === "Welcome to BriefReady" ? <>Welcome to <span className="bg-linear-to-r from-violet-700 to-blue-600 bg-clip-text text-transparent">BriefReady</span></> : heading}
          </h2>
          {otpSent && <p className="mt-2 text-sm leading-6 text-slate-500">Enter the six-digit code sent to {maskEmail(destination)}.</p>}

          <form className="mt-7 space-y-4" onSubmit={(event) => void submit(event)}>
            {mode === "signup" && !otpSent && <label className="block text-sm font-semibold text-[#292a4e]">Full name
              <input required minLength={2} maxLength={80} autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" className="mt-2 w-full rounded-xl border border-[#dedff2] bg-white/90 px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10" />
            </label>}

            <label className="block text-sm font-semibold text-[#292a4e]">Email address
              <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={otpSent} placeholder="you@company.com" className="mt-2 w-full rounded-xl border border-[#dedff2] bg-white/90 px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10 disabled:bg-slate-50" />
            </label>

            {mode === "login" && emailMode === "password" && !otpSent && <label className="block text-sm font-semibold text-[#292a4e]">Password
              <span className="mt-2 flex rounded-xl border border-[#dedff2] bg-white/90 focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-500/10">
                <input required type={showPassword ? "text" : "password"} minLength={8} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" className="min-w-0 flex-1 rounded-l-xl bg-transparent px-4 py-3 text-sm outline-none" />
                <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} className="px-3 text-xs font-semibold text-violet-700">{showPassword ? "Hide" : "Show"}</button>
              </span>
            </label>}

            {mode === "signup" && !otpSent && <>
              <label className="block text-sm font-semibold text-[#292a4e]">Password
                <span className="mt-2 flex rounded-xl border border-[#dedff2] bg-white/90 focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-500/10">
                  <input required type={showPassword ? "text" : "password"} minLength={8} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" className="min-w-0 flex-1 rounded-l-xl bg-transparent px-4 py-3 text-sm outline-none" />
                  <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} className="px-3 text-xs font-semibold text-violet-700">{showPassword ? "Hide" : "Show"}</button>
                </span>
              </label>
              <label className="block text-sm font-semibold text-[#292a4e]">Confirm password
                <input required type={showPassword ? "text" : "password"} minLength={8} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter your password" className="mt-2 w-full rounded-xl border border-[#dedff2] bg-white/90 px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10" />
              </label>
            </>}

            {mode === "login" && emailMode === "otp" && otpSent && <div>
              <span className="block text-sm font-semibold text-[#292a4e]">Six-digit verification code</span>
              <div className="mt-2 flex justify-between gap-2" onPaste={pasteOtp}>
                {otpDigits.map((digit, index) => <input key={index} ref={(node) => { otpRefs.current[index] = node; }} type="text" inputMode="numeric" autoComplete={index === 0 ? "one-time-code" : "off"} aria-label={`Code digit ${index + 1}`} value={digit} onChange={(event) => changeOtpDigit(index, event.target.value)} onKeyDown={(event) => handleOtpKeyDown(index, event)} maxLength={1} className="h-12 w-11 rounded-xl border border-[#dedff2] bg-white/90 text-center text-lg font-semibold text-[#171936] outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10 sm:w-12" />)}
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <button type="button" onClick={() => { resetOtp(); clearNotices(); }} className="font-semibold text-violet-700 hover:underline">Change email</button>
                <button type="button" disabled={resendSeconds > 0 || busy} onClick={() => void resendOtp()} className="font-semibold text-violet-700 hover:underline disabled:cursor-not-allowed disabled:text-slate-400">{resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : "Resend code"}</button>
              </div>
            </div>}

            {mode === "login" && emailMode === "password" && !otpSent && <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-violet-600" />Keep me signed in on this device
            </label>}

            {mode === "signup" && !otpSent && <label className="flex items-start gap-2 text-xs leading-5 text-slate-600">
              <input required type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-violet-600" />
              <span>I agree to the <a href="/terms" className="font-semibold text-violet-700 underline">Terms of Service</a> and <a href="/privacy" className="font-semibold text-violet-700 underline">Privacy Policy</a>.</span>
            </label>}

            {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-5 text-rose-800">{error}</p>}
            {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-5 text-emerald-800">{message}</p>}

            <button disabled={busy} className="briefready-primary-action px-4 py-3.5 text-sm" type="submit">
              {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />}
              {busy ? "Please wait…" : otpSent ? "Verify and continue" : emailMode === "otp" && mode === "login" ? "Send email code" : mode === "login" ? "Log in with email" : "Create account"}
              {!busy && <span aria-hidden="true">→</span>}
            </button>
          </form>

          {mode === "login" && emailMode === "password" && !otpSent && <Link to="/password-reset" className="mt-4 inline-block text-sm font-semibold text-violet-700 hover:underline">Forgot your password?</Link>}
        </div>
      </section>
    </main>
  );
}
