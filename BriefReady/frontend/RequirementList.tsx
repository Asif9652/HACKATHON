import type { Requirement } from "./brief";
import StatusBadge from "./StatusBadge";

export default function RequirementList({ requirements }: { requirements: Requirement[] }) {
  if (!requirements.length) {
    return <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">No requirement details were returned for this brief.</p>;
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {requirements.map((requirement) => {
        const evidence = Array.isArray(requirement.evidence)
          ? requirement.evidence
          : requirement.evidence
            ? [requirement.evidence]
            : [];

        return (
          <article key={requirement.id} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-ink">{requirement.label}</h3>
                <p className="mt-1 text-sm leading-5 text-slate-500">{requirement.detail}</p>
              </div>
              <StatusBadge status={requirement.status} />
            </div>
            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Evidence from request</p>
              {evidence.length ? (
                <ul className="mt-2 space-y-2">
                  {evidence.map((quote, index) => (
                    <li key={`${requirement.id}-${index}`} className="border-l-2 border-moss/40 pl-3 text-sm leading-6 text-slate-600">“{quote.replace(/^['“”]+|['“”]+$/g, "") }”</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-slate-400">No clear detail included yet.</p>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
