import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import BriefEditor from "./BriefEditor";
import CopyButton from "./CopyButton";
import RequirementList from "./RequirementList";
import StatusBadge from "./StatusBadge";
import { deleteBrief, getBrief, updateBrief } from "./api";
import type { Brief } from "./brief";

export default function BriefDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [brief, setBrief] = useState<Brief | null>(null);
  const [request, setRequest] = useState("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getBrief(id);
      setBrief(result);
      setRequest(result.originalRequest);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t load this brief. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await updateBrief(id, request.trim(), brief?.historyConversationId);
      setBrief(updated);
      setRequest(updated.originalRequest);
      setEditing(false);
      setNotice("Changes saved and brief re-analyzed.");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t save your changes. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!window.confirm("Delete this brief? This can’t be undone.")) return;
    setError("");
    try {
      await deleteBrief(id);
      navigate("/dashboard", { replace: true });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t delete this brief. Please try again.");
    }
  }

  if (loading) return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading brief…</div>;
  if (!brief) return <div><Link to="/dashboard" className="text-sm font-medium text-slate-500 hover:text-ink">← Saved briefs</Link><div role="alert" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">{error || "Brief not found."}<button onClick={() => void load()} className="ml-3 font-semibold underline">Retry</button></div></div>;

  return (
    <div>
      <Link to="/dashboard" className="text-sm font-medium text-slate-500 hover:text-ink">← Saved briefs</Link>
      <header className="mt-7 flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-3"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-moss">Brief review</p><StatusBadge status={brief.state} /></div><h1 className="mt-2 max-w-3xl wrap-break-word text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{brief.title || "Untitled request"}</h1><p className="mt-2 text-sm text-slate-500">Review the evidence, fill in the gaps, and save a brief your team can use.</p></div>
        <div className="flex shrink-0 flex-wrap gap-2"><button onClick={() => { setEditing((value) => !value); setRequest(brief.originalRequest); setError(""); }} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:bg-slate-50">{editing ? "Cancel edit" : "Edit request"}</button><CopyButton brief={brief} /><button onClick={() => void remove()} className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-100">Delete</button></div>
      </header>

      {error && <p role="alert" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

      <section className="mt-8 grid gap-4 lg:grid-cols-2" aria-label="Engineering summary">
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-moss">Problem statement</p><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{brief.problemStatement}</p></article>
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-moss">Expected output</p><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{brief.expectedOutput}</p></article>
      </section>

      {editing ? <div className="mt-8"><BriefEditor value={request} saving={saving} onChange={setRequest} onSave={() => void save()} onCancel={() => { setRequest(brief.originalRequest); setEditing(false); setError(""); }} /></div> : (
        <section className="mt-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7"><div className="flex items-center justify-between gap-3"><h2 className="text-base font-semibold text-ink">Original request</h2><button onClick={() => setEditing(true)} className="text-xs font-semibold text-moss hover:underline">Edit</button></div><p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-600">{brief.originalRequest}</p></section>
      )}

      <section className="mt-10"><div className="mb-5 flex items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-moss">What we know</p><h2 className="mt-2 text-xl font-semibold text-ink">Requirement check</h2></div><p className="text-xs text-slate-400">{brief.requirements.filter((item) => item.status === "Confirmed").length} of {brief.requirements.length} confirmed</p></div><RequirementList requirements={brief.requirements} /></section>

      <section className="mt-10 grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#f1f4eb]">✓</span><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Next steps</p><h2 className="font-semibold text-ink">Client checklist</h2></div></div>{brief.checklist.length ? <ul className="mt-5 space-y-3">{brief.checklist.map((item, index) => <li key={`${index}-${item}`} className="flex gap-3 text-sm leading-5 text-slate-600"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-slate-200 text-[10px] text-slate-400">{index + 1}</span>{item}</li>)}</ul> : <p className="mt-5 text-sm text-slate-500">All core details are covered. Confirm the checklist with your team.</p>}</div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50">?</span><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Close the gaps</p><h2 className="font-semibold text-ink">Questions for the client</h2></div></div>{brief.questions.length ? <ul className="mt-5 space-y-3">{brief.questions.map((question) => <li key={question} className="flex gap-3 text-sm leading-5 text-slate-600"><span className="text-moss">↗</span>{question}</li>)}</ul> : <p className="mt-5 text-sm text-slate-500">No follow-up questions. The brief has the core details it needs.</p>}</div>
      </section>
      <div className="mt-9 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between"><button onClick={() => void remove()} className="self-start rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50">Delete brief</button><CopyButton brief={brief} /></div>
    </div>
  );
}
