import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { analyzeBrief, listBriefs, saveAnalyzedBrief } from "./api";
import type { Brief, BriefAnalysis } from "./brief";
import RequirementList from "./RequirementList";
import StatusBadge from "./StatusBadge";

const MAX_REQUEST_LENGTH = 250000;
const sampleRequest = "We need a booking website for independent fitness coaches. Clients should be able to view class times and reserve a session. Please use a calm, welcoming style. We hope to launch this summer.";
type AnalysisPreview = BriefAnalysis & { originalRequest: string; state: Brief["state"]; conversationId: string };
type SaveChoice = "pending" | "saved" | "history-only";

function dateLabel(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
}

export default function WorkspacePage() {
  const [briefs, setBriefs] = useState<Brief[]>([]);
  const [activeBriefId, setActiveBriefId] = useState("");
  const [analysisPreview, setAnalysisPreview] = useState<AnalysisPreview | null>(null);
  const [request, setRequest] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [savingBrief, setSavingBrief] = useState(false);
  const [saveChoice, setSaveChoice] = useState<SaveChoice>("pending");
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    void listBriefs()
      .then((result) => { if (mounted) setBriefs(result); })
      .catch((problem: unknown) => {
        if (mounted) setError(problem instanceof Error ? problem.message : "Couldn’t load saved briefs. Please try again.");
      })
      .finally(() => { if (mounted) setLoadingHistory(false); });
    return () => { mounted = false; };
  }, []);

  const activeBrief = briefs.find((brief) => brief.id === activeBriefId) ?? null;
  const displayedAnalysis = activeBrief ?? analysisPreview;

  function startNewAnalysis() {
    setActiveBriefId("");
    setAnalysisPreview(null);
    setRequest("");
    setSaveChoice("pending");
    setError("");
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const originalRequest = request.trim();
    if (originalRequest.length < 8 || analyzing) return;

    setAnalyzing(true);
    setError("");
    try {
      const result = await analyzeBrief(originalRequest);
      setActiveBriefId("");
      setAnalysisPreview({
        ...result.analysis,
        originalRequest,
        conversationId: result.conversationId,
        state: result.analysis.questions.length > 0 ? "Needs client input" : "Ready",
      });
      setSaveChoice("pending");
      setRequest("");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t analyze this request; try again.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function saveCurrentAnalysis() {
    if (!analysisPreview || savingBrief) return;
    setSavingBrief(true);
    setError("");
    try {
      const saved = await saveAnalyzedBrief(analysisPreview.originalRequest, analysisPreview, analysisPreview.conversationId);
      setBriefs((current) => [saved, ...current.filter((item) => item.id !== saved.id)].slice(0, 100));
      setActiveBriefId(saved.id);
      setAnalysisPreview(null);
      setSaveChoice("saved");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t save this brief. Your analysis is still in Chat history.");
    } finally {
      setSavingBrief(false);
    }
  }

  return (
    <div className="relative isolate grid min-h-[calc(100vh-8rem)] gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="relative z-10 max-h-56 overflow-y-auto rounded-2xl border border-white/70 bg-white/80 p-3 shadow-lg shadow-indigo-900/5 backdrop-blur-xl lg:max-h-[calc(100vh-9rem)]" aria-label="Saved briefs">
        <div className="flex items-center justify-between gap-2 px-2 py-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Saved briefs</h2>
          <button type="button" onClick={startNewAnalysis} className="rounded-lg bg-ink px-2.5 py-2 text-xs font-semibold text-white hover:bg-violet-700">＋ New analysis</button>
        </div>
        {loadingHistory ? <p className="px-2 py-4 text-xs text-slate-500">Loading saved briefs…</p> : briefs.length === 0 ? (
          <p className="px-2 py-4 text-xs leading-5 text-slate-500">Briefs you choose to save will appear here. Every analysis is also kept in Chat history.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {briefs.map((brief) => (
              <li key={brief.id}>
                <Link to={`/briefs/${encodeURIComponent(brief.id)}`} aria-label={`Open saved brief: ${brief.title || "Untitled brief"}`} className={`block w-full rounded-xl px-3 py-3 text-left transition ${activeBriefId === brief.id ? "bg-violet-100 text-ink" : "text-slate-700 hover:bg-white"}`}>
                  <span className="block truncate text-sm font-medium">{brief.title || "Untitled brief"}</span>
                  <span className="mt-1 block text-xs text-slate-500">{dateLabel(brief.updatedAt)}</span>
                  <span className="mt-2 block text-[11px] font-semibold text-violet-700">Open brief →</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link to="/history" className="mt-3 block rounded-xl px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-white">View all analyses →</Link>
      </aside>

      <section className="relative z-10 flex min-h-[70vh] min-w-0 flex-col overflow-hidden rounded-2xl border border-white/80 bg-white/75 shadow-xl shadow-indigo-950/10 backdrop-blur-2xl lg:min-h-[calc(100vh-9rem)]" aria-label="Brief Ready request workspace">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/70 px-5 py-4 sm:px-7">
          <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-700">Brief Ready</p><p className="mt-1 text-sm font-semibold text-ink">Client request analyzer</p></div>
          <div className="flex flex-wrap items-center gap-2">
            {activeBrief && <Link to={`/briefs/${activeBrief.id}`} className="rounded-lg border border-slate-200 bg-white/80 px-3 py-2 text-xs font-semibold text-ink hover:bg-white">Open full brief</Link>}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-7 sm:py-8" aria-live="polite">
          {displayedAnalysis ? (
            <div className="mx-auto w-full max-w-none space-y-6">
              <details className="rounded-xl border border-slate-200/80 bg-white/70 px-4 py-3 text-sm shadow-sm">
                <summary className="cursor-pointer font-medium text-slate-600">View original client request (source text)</summary>
                <p className="mt-3 whitespace-pre-wrap wrap-break-word border-t border-slate-200 pt-3 leading-6 text-slate-600">{displayedAnalysis.originalRequest}</p>
              </details>
              <article className="w-full rounded-2xl border border-white/80 bg-white/90 p-5 shadow-lg backdrop-blur-xl sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-700">Gemini AI analysis · tailored to this request</p><h1 className="mt-2 text-xl font-semibold tracking-tight text-ink sm:text-2xl">{displayedAnalysis.title}</h1></div><StatusBadge status={displayedAnalysis.state} /></div>
                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  <section className="min-h-44 rounded-xl bg-[#f7f8ff]/90 p-5"><h2 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Problem statement</h2><p className="mt-2 whitespace-pre-wrap wrap-break-word text-sm leading-7 text-slate-700">{displayedAnalysis.problemStatement}</p></section>
                  <section className="min-h-44 rounded-xl bg-[#f7f8ff]/90 p-5"><h2 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Expected output</h2><p className="mt-2 whitespace-pre-wrap wrap-break-word text-sm leading-7 text-slate-700">{displayedAnalysis.expectedOutput}</p></section>
                </div>
                <section className="mt-7"><div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-700">What the client specified</p><h2 className="mt-1 text-lg font-semibold text-ink">Requirements</h2></div><p className="text-xs text-slate-500">Use these as a starting point and confirm with the client.</p></div><RequirementList requirements={displayedAnalysis.requirements} /></section>
                <div className="mt-7 grid gap-4 md:grid-cols-2">
                  <section className="min-h-44 rounded-xl border border-slate-200/80 bg-white/80 p-5"><h2 className="font-semibold text-ink">Engineer checklist</h2>{displayedAnalysis.checklist.length ? <ul className="mt-3 space-y-2">{displayedAnalysis.checklist.map((item, index) => <li key={`${index}-${item}`} className="flex gap-2 text-sm leading-6 text-slate-700"><span className="font-semibold text-violet-700">{index + 1}.</span>{item}</li>)}</ul> : <p className="mt-3 text-sm text-slate-600">No extra checklist items are needed.</p>}</section>
                  <section className="min-h-44 rounded-xl border border-slate-200/80 bg-white/80 p-5"><h2 className="font-semibold text-ink">Questions that block progress</h2>{displayedAnalysis.questions.length ? <ul className="mt-3 space-y-2">{displayedAnalysis.questions.map((item) => <li key={item} className="flex gap-2 text-sm leading-6 text-slate-700"><span className="text-violet-700">?</span>{item}</li>)}</ul> : <p className="mt-3 text-sm text-slate-600">No blocking client questions were found.</p>}</section>
                </div>
              </article>
              {analysisPreview && <section className="rounded-2xl border border-violet-200 bg-white/90 p-5 shadow-sm sm:flex sm:items-center sm:justify-between sm:gap-5" aria-label="Save this analysis as a brief">
                <div>
                  <h2 className="font-semibold text-ink">Keep this brief?</h2>
                  <p className="mt-1 text-sm leading-6 text-slate-600">Your analysis is already in Chat history. Save it to Saved briefs for easy access and editing.</p>
                  {error && <p role="alert" className="mt-2 text-sm text-rose-800">{error}</p>}
                </div>
                {saveChoice === "pending" ? <div className="mt-4 flex shrink-0 flex-wrap gap-2 sm:mt-0">
                  <button type="button" onClick={() => void saveCurrentAnalysis()} disabled={savingBrief} className="rounded-xl bg-violet-700 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-violet-800 disabled:opacity-60">{savingBrief ? "Saving…" : "Save brief"}</button>
                  <button type="button" onClick={() => setSaveChoice("history-only")} disabled={savingBrief} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">Keep in history</button>
                </div> : <p role="status" className="mt-3 shrink-0 rounded-xl bg-violet-50 px-4 py-3 text-sm font-medium text-violet-800 sm:mt-0">This analysis is in Chat history and not in Saved briefs.</p>}
              </section>}
            </div>
          ) : (
            <div className="grid min-h-[48vh] place-items-center text-center">
              <div className="max-w-xl"><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-violet-100 text-xl text-violet-700">✳</div><h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Let’s get the brief clear.</h1><p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-600">Paste the client’s request. Brief Ready will surface what is confirmed, unclear, or truly blocking the engineer.</p><button type="button" onClick={() => setRequest(sampleRequest)} className="mt-5 text-xs font-semibold text-violet-700 hover:underline">Try a sample request</button></div>
            </div>
          )}
        </div>

        <form onSubmit={(event) => void submitRequest(event)} className="border-t border-white/70 bg-white/55 p-4 backdrop-blur-xl sm:px-6 sm:py-5">
          {error && <p role="alert" className="mx-auto mb-3 max-w-6xl rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
          <div className="mx-auto w-full max-w-6xl rounded-2xl border border-white bg-white/95 p-4 shadow-xl shadow-indigo-950/10 transition focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-400/15 sm:p-5">
            <label htmlFor="client-request" className="sr-only">Paste the client request</label>
            <textarea id="client-request" required minLength={8} maxLength={MAX_REQUEST_LENGTH} rows={8} value={request} onChange={(event) => setRequest(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (request.trim().length >= 8 && !analyzing) event.currentTarget.form?.requestSubmit(); } }} placeholder="Paste the client's project request…" disabled={analyzing} className="max-h-[50vh] min-h-44 w-full resize-y border-0 bg-transparent px-2 py-2 text-sm leading-7 text-ink outline-none placeholder:text-slate-400 focus:ring-0 disabled:opacity-60" />
            <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="px-2 text-xs text-slate-500">{request.length.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} characters · Enter to analyze · Shift+Enter for a new line · Private to your account</p>
              <button type="submit" disabled={analyzing || request.trim().length < 8} className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50">
                {analyzing && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />}
                {analyzing ? "Analyzing request…" : "Analyze request"}<span aria-hidden="true">↑</span>
              </button>
            </div>
          </div>
          {analyzing && <p role="status" className="mt-3 text-center text-xs text-slate-600">Checking the client’s stated requirements and only flagging details that block implementation…</p>}
        </form>
      </section>
    </div>
  );
}
