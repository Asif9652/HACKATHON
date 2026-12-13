type Props = {
  value: string;
  saving: boolean;
  onChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
};

export default function BriefEditor({ value, saving, onChange, onSave, onCancel }: Props) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7">
      <label htmlFor="edit-request" className="block text-sm font-semibold text-ink">Edit original request</label>
      <p className="mt-1 text-xs text-slate-500">Saving will re-analyze the request and update evidence and follow-up questions.</p>
      <textarea id="edit-request" value={value} maxLength={250000} onChange={(event) => onChange(event.target.value)} className="mt-4 min-h-72 max-h-[50vh] w-full resize-y rounded-xl border border-slate-200 bg-white/90 p-4 text-sm leading-7 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-400/15" />
      <p className="mt-2 text-right text-xs text-slate-400">{value.length.toLocaleString()} / 250,000 characters</p>
      <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row">
        <button type="button" onClick={onCancel} disabled={saving} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
        <button type="button" onClick={onSave} disabled={saving || value.trim().length < 8} className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white hover:bg-moss disabled:cursor-not-allowed disabled:opacity-50">
          {saving && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />}
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </section>
  );
}
