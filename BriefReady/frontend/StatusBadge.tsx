import type { BriefState, RequirementStatus } from "./brief";

type Status = RequirementStatus | BriefState;

const styles: Record<Status, string> = {
  Confirmed: "bg-emerald-50 text-emerald-800 ring-emerald-700/10",
  Unclear: "bg-amber-50 text-amber-800 ring-amber-700/10",
  Missing: "bg-rose-50 text-rose-800 ring-rose-700/10",
  Ready: "bg-emerald-50 text-emerald-800 ring-emerald-700/10",
  "Needs client input": "bg-amber-50 text-amber-800 ring-amber-700/10",
};

export default function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${styles[status]}`}>
      {status}
    </span>
  );
}
