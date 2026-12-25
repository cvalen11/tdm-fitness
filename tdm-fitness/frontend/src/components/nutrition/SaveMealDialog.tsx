import { useState } from "react";
import { api } from "../../lib/api";
import type { Meal } from "../../lib/types";
import { MEAL_LABELS } from "../../lib/nutrition";
import { useDialog } from "../../lib/useDialog";

/** Names what's logged for a meal so it can be logged again in one tap. */
export default function SaveMealDialog({
  date,
  meal,
  onClose,
  onSaved,
}: {
  date: string;
  meal: Meal;
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const ref = useDialog<HTMLFormElement>(onClose);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSaved((await api.saveMeal({ name: name.trim(), date, meal })).name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the meal");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center">
      <form
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-meal-title"
        tabIndex={-1}
        onSubmit={save}
        className="w-full max-w-sm rounded-t-2xl border border-graphite-700 bg-graphite-800 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none sm:rounded-2xl"
      >
        <h3 id="save-meal-title" className="text-lg font-semibold text-chalk-100">
          Save this {MEAL_LABELS[meal].toLowerCase()} as a meal
        </h3>
        <label className="mt-4 block">
          <span className="field-label">Name</span>
          <input
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Usual breakfast"
            className="field"
          />
        </label>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-400">
            {error}
          </p>
        )}
        <div className="mt-5 flex gap-3">
          <button type="button" onClick={onClose} className="btn-secondary flex-1">
            Cancel
          </button>
          <button type="submit" disabled={busy || !name.trim()} className="btn-primary flex-1">
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
