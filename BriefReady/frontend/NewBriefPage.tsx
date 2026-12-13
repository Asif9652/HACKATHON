import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import RequestForm from "./RequestForm";
import { createBrief } from "./api";

export default function NewBriefPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function analyze(originalRequest: string) {
    setLoading(true);
    setError("");
    try {
      const brief = await createBrief(originalRequest);
      if (!brief?.id) throw new Error("The backend returned an unexpected result. Please try again.");
      navigate(`/briefs/${brief.id}`);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t analyze this request; try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <Link to="/dashboard" className="text-sm font-medium text-slate-500 hover:text-ink">← Saved briefs</Link>
      <div className="mt-7 max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-moss">Start with the source</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">What did the client ask for?</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">Paste the email, message, or notes in their own words. We’ll turn it into a brief you can review and share.</p>
      </div>
      <RequestForm isLoading={loading} error={error} onAnalyze={analyze} />
      <aside className="mt-12 max-w-3xl rounded-2xl bg-[#eef2e9] p-5 sm:p-6"><p className="text-sm font-semibold text-ink">A helpful starting point</p><p className="mt-2 text-sm leading-6 text-slate-600">Include the outcome, audience, deliverables, timing, budget, and any tone or reference notes you already have. Missing details become follow-up questions.</p></aside>
    </div>
  );
}
