import { useState } from "react";
import type { Brief } from "./brief";

export default function CopyButton({ brief }: { brief: Brief }) {
  const [feedback, setFeedback] = useState("");

  async function copy() {
    const content = [
      brief.title,
      "",
      "Problem statement",
      brief.problemStatement,
      "",
      "Expected output",
      brief.expectedOutput,
      "",
      "Original request",
      brief.originalRequest,
      "",
      "Requirements",
      ...brief.requirements.map((item) => {
        const evidence = Array.isArray(item.evidence) ? item.evidence.join("; ") : item.evidence;
        return `- ${item.label}: ${item.status}${evidence ? ` — “${evidence}”` : ""}`;
      }),
      "",
      "Client questions",
      ...(brief.questions.length ? brief.questions.map((question) => `- ${question}`) : ["- No follow-up questions yet."]),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(content);
      setFeedback("Copied");
    } catch {
      setFeedback("Copy failed");
    }
    window.setTimeout(() => setFeedback(""), 2200);
  }

  return (
    <button type="button" onClick={() => void copy()} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-slate-50">
      {feedback || "Copy brief"}
    </button>
  );
}
