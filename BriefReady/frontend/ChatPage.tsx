import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Brief } from "./brief";
import type { ChatMessage, Conversation } from "./chat";
import { deleteConversation, listConversations, listMessages } from "./chatApi";
import { listBriefs } from "./api";

type HistoryEntry =
  | { key: string; kind: "brief"; title: string; updatedAt: string; brief: Brief }
  | { key: string; kind: "conversation"; title: string; updatedAt: string; conversation: Conversation };

function friendlyDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function briefAsHistoryText(brief: Brief): string {
  const requirements = brief.requirements.length
    ? brief.requirements.map((item) => `- ${item.status}: ${item.label}\n  ${item.detail}${item.evidence ? `\n  Evidence: “${Array.isArray(item.evidence) ? item.evidence.join(" · ") : item.evidence}”` : ""}`).join("\n")
    : "- No separate requirements were extracted.";
  const checklist = brief.checklist.length ? brief.checklist.map((item) => `- ${item}`).join("\n") : "- No extra checklist items.";
  const questions = brief.questions.length ? brief.questions.map((item) => `- ${item}`).join("\n") : "- No blocking client questions.";
  return [
    `ENGINEER-READY ANALYSIS: ${brief.title}`,
    "",
    "PROBLEM STATEMENT",
    brief.problemStatement,
    "",
    "EXPECTED OUTPUT",
    brief.expectedOutput,
    "",
    "REQUIREMENTS",
    requirements,
    "",
    "ENGINEER CHECKLIST",
    checklist,
    "",
    "QUESTIONS FOR THE CLIENT",
    questions,
  ].join("\n");
}

export default function ChatPage() {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [activeKey, setActiveKey] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    setError("");
    try {
      const [conversations, briefs] = await Promise.all([listConversations(), listBriefs()]);
      const linkedConversationIds = new Set(briefs.map((brief) => brief.historyConversationId).filter((id): id is string => Boolean(id)));
      const nextEntries: HistoryEntry[] = [
        ...briefs.map((brief) => ({ key: `brief:${brief.id}`, kind: "brief" as const, title: brief.title || "Saved analysis", updatedAt: brief.updatedAt, brief })),
        ...conversations
          .filter((conversation) => !linkedConversationIds.has(conversation.id))
          .map((conversation) => ({ key: `conversation:${conversation.id}`, kind: "conversation" as const, title: "Analysis", updatedAt: conversation.updatedAt, conversation })),
      ].sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime());
      setEntries(nextEntries);
      setActiveKey((current) => nextEntries.some((entry) => entry.key === current) ? current : nextEntries[0]?.key ?? "");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t load your analysis history. Please try again.");
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => { void loadHistory(); }, [loadHistory]);

  const activeEntry = entries.find((entry) => entry.key === activeKey) ?? null;

  useEffect(() => {
    if (!activeEntry || activeEntry.kind === "brief") {
      setMessages([]);
      return;
    }

    let current = true;
    setMessages([]);
    setLoadingMessages(true);
    setError("");
    void listMessages(activeEntry.conversation.id)
      .then((result) => { if (current) setMessages(result); })
      .catch((problem: unknown) => {
        if (current) setError(problem instanceof Error ? problem.message : "Couldn’t load this analysis.");
      })
      .finally(() => { if (current) setLoadingMessages(false); });
    return () => { current = false; };
  }, [activeEntry]);

  async function removeConversation(entry: Extract<HistoryEntry, { kind: "conversation" }>) {
    if (!window.confirm("Delete this analysis from your history? This can’t be undone.")) return;
    setError("");
    try {
      await deleteConversation(entry.conversation.id);
      const remaining = entries.filter((item) => item.key !== entry.key);
      setEntries(remaining);
      if (activeKey === entry.key) setActiveKey(remaining[0]?.key ?? "");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t delete this analysis.");
    }
  }

  const analysisMessages = messages.filter((message) => message.role === "assistant");
  const analysisText = activeEntry?.kind === "brief"
    ? briefAsHistoryText(activeEntry.brief)
    : analysisMessages.map((message) => message.content).join("\n\n");

  return (
    <div className="relative isolate rounded-3xl p-1 sm:p-2">
      <header className="relative z-10 mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700">Your workspace</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Analysis history</h1>
        <p className="mt-2 text-sm text-slate-600">Past saved briefs and new analyses appear here. Original requests stay private and are not displayed.</p>
      </header>

      {error && <p role="alert" className="relative z-10 mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}

      <div className="relative z-10 grid min-h-[70vh] gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-white/80 bg-white/85 p-4 shadow-lg shadow-indigo-950/10 backdrop-blur-xl" aria-label="Analysis history list">
          <h2 className="text-sm font-semibold text-ink">Previous analyses</h2>
          {loadingHistory ? (
            <p className="mt-5 text-sm text-slate-600">Loading your history…</p>
          ) : entries.length === 0 ? (
            <p className="mt-5 rounded-xl bg-violet-50 p-4 text-sm leading-6 text-slate-600">Your analyses will appear here after you submit a request from the New analysis page.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {entries.map((entry) => (
                <li key={entry.key} className="flex items-start gap-2">
                  <button type="button" aria-pressed={activeKey === entry.key} onClick={() => setActiveKey(entry.key)} className={`min-w-0 flex-1 rounded-xl px-3 py-3 text-left transition ${activeKey === entry.key ? "bg-violet-100 text-ink" : "text-slate-700 hover:bg-violet-50"}`}>
                    <span className="block truncate text-sm font-medium">{entry.title}</span>
                    <span className="mt-1 block text-xs text-slate-500">{entry.kind === "brief" ? "Saved brief · " : "Analysis · "}{friendlyDate(entry.updatedAt)}</span>
                  </button>
                  {entry.kind === "conversation" && <button type="button" onClick={() => void removeConversation(entry)} aria-label={`Delete analysis from ${friendlyDate(entry.updatedAt)}`} className="rounded-lg px-2 py-2 text-sm text-slate-500 hover:bg-rose-50 hover:text-rose-700">×</button>}
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="flex min-h-[70vh] min-w-0 flex-col rounded-2xl border border-white/80 bg-white/85 shadow-xl shadow-indigo-950/10 backdrop-blur-2xl" aria-label="Selected analysis">
          <div className="flex items-center justify-between gap-3 border-b border-white/80 px-5 py-4 sm:px-6">
            <div className="min-w-0"><h2 className="truncate font-semibold text-ink">{activeEntry?.kind === "brief" ? activeEntry.brief.title : "Brief Ready analysis"}</h2>{activeEntry && <p className="mt-1 text-xs text-slate-500">{activeEntry.kind === "brief" ? "Saved brief" : "Saved analysis"} · {friendlyDate(activeEntry.updatedAt)}</p>}</div>
            {activeEntry?.kind === "brief" && <Link to={`/briefs/${activeEntry.brief.id}`} className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-50">Open saved brief</Link>}
          </div>
          <div className="flex-1 overflow-y-auto p-5 sm:p-6" aria-live="polite">
            {!activeEntry ? (
              <div className="grid h-full min-h-64 place-items-center text-center"><div><p className="font-semibold text-ink">Your analysis will show here</p><p className="mt-2 text-sm text-slate-600">History is read-only. Start requests from New analysis.</p></div></div>
            ) : activeEntry.kind === "conversation" && loadingMessages ? (
              <p className="text-sm text-slate-600">Loading analysis…</p>
            ) : analysisText ? (
              <article className="w-full rounded-2xl border border-white bg-white/90 px-5 py-5 text-sm leading-7 text-slate-800 shadow-sm sm:px-7 sm:py-6">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.14em] text-violet-700">Gemini AI analysis</p>
                <p className="whitespace-pre-wrap wrap-break-word">{analysisText}</p>
              </article>
            ) : (
              <div className="grid h-full min-h-64 place-items-center text-center"><p className="text-sm text-slate-600">No analysis content was saved for this entry.</p></div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
