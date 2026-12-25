import { useState } from "react";
import type { AmountUnit, Facts, Meal } from "../../lib/types";
import { MEALS, MEAL_LABELS, fmt, scaleFacts, servingsFor } from "../../lib/nutrition";
import { useDialog } from "../../lib/useDialog";

export type AmountValues = { amount: number; unit: AmountUnit; meal: Meal };

/**
 * Bottom dialog to choose how much of a food (servings or grams) and which
 * meal, with a live preview of the resulting calories/macros. Used both to
 * log a food and to edit a logged entry.
 */
export default function AmountDialog({
  title,
  subtitle,
  perServing,
  servingLabel,
  servingGrams,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  onDelete,
  extra,
}: {
  title: string;
  subtitle?: string;
  perServing: Facts;
  servingLabel: string;
  servingGrams: number | null;
  initial: AmountValues;
  submitLabel: string;
  onSubmit: (v: AmountValues) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => Promise<void>;
  /** Extra controls under the buttons (e.g. "Edit food"). */
  extra?: React.ReactNode;
}) {
  const [amount, setAmount] = useState(String(initial.amount));
  const [unit, setUnit] = useState<AmountUnit>(servingGrams ? initial.unit : "serving");
  const [meal, setMeal] = useState<Meal>(initial.meal);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ref = useDialog<HTMLDivElement>(onCancel);

  const n = Number(amount);
  const valid = amount.trim() !== "" && Number.isFinite(n) && n > 0;
  const servings = valid ? servingsFor(n, unit, servingGrams) : null;
  const preview = servings === null ? null : scaleFacts(perServing, servings);

  function switchUnit(next: AmountUnit) {
    if (next === unit || !servingGrams) return;
    // Convert the current amount so the preview doesn't jump.
    if (valid) {
      const converted = next === "g" ? n * servingGrams : n / servingGrams;
      setAmount(String(Math.round(converted * 100) / 100));
    }
    setUnit(next);
  }

  async function submit() {
    if (!valid) return setError("Enter an amount more than 0.");
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ amount: n, unit, meal });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(false);
    }
  }

  async function remove() {
    if (!onDelete) return;
    setBusy(true);
    try {
      await onDelete();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[48] flex items-end justify-center bg-black/60" onClick={onCancel}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="outline-none max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-graphite-700 bg-graphite-900 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold text-chalk-100">{title}</h3>
        {subtitle && <p className="text-sm text-chalk-500">{subtitle}</p>}

        <div className="mt-4 flex gap-2">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onFocus={(e) => e.target.select()}
            className="field w-28 text-center text-lg tabular"
            aria-label="Amount"
          />
          <div className="flex flex-1 rounded-lg border border-graphite-700 p-0.5">
            {(["serving", "g"] as const).map((u) => (
              <button
                key={u}
                onClick={() => switchUnit(u)}
                aria-pressed={unit === u}
                disabled={u === "g" && !servingGrams}
                className={`flex-1 rounded-md py-2 text-sm font-medium disabled:opacity-40 ${
                  unit === u ? "bg-iron-500 text-graphite-950" : "text-chalk-300"
                }`}
              >
                {u === "serving" ? "Servings" : "Grams"}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-1 text-xs text-chalk-500">
          1 serving = {servingLabel}
          {servingGrams ? ` (${fmt(servingGrams, 1)} g)` : " - add a gram weight to the food to log in grams"}
        </p>

        <div className="mt-4 grid grid-cols-4 gap-2 text-center">
          {[
            ["Calories", preview?.calories, ""],
            ["Protein", preview?.protein, "g"],
            ["Carbs", preview?.carbs, "g"],
            ["Fat", preview?.fat, "g"],
          ].map(([label, value, u]) => (
            <div key={label as string} className="rounded-lg bg-graphite-800 py-2">
              <p className="text-lg font-semibold tabular text-chalk-100">
                {fmt(value as number | undefined)}
                <span className="text-xs text-chalk-500">{u}</span>
              </p>
              <p className="text-[11px] text-chalk-500">{label}</p>
            </div>
          ))}
        </div>
        {preview && (preview.fiber !== null || preview.sugar !== null) && (
          <p className="mt-1 text-center text-xs text-chalk-500">
            Fiber {fmt(preview.fiber, 1)} g · Sugar {fmt(preview.sugar, 1)} g
          </p>
        )}

        <div className="mt-4 grid grid-cols-4 gap-1.5">
          {MEALS.map((m) => (
            <button
              key={m}
              onClick={() => setMeal(m)}
              aria-pressed={meal === m}
              className={`rounded-lg py-2 text-sm font-medium ${
                meal === m ? "bg-iron-500 text-graphite-950" : "border border-graphite-700 text-chalk-300"
              }`}
            >
              {MEAL_LABELS[m]}
            </button>
          ))}
        </div>

        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

        <div className="mt-4 flex gap-3">
          <button onClick={onCancel} className="btn-secondary flex-1">
            Cancel
          </button>
          <button onClick={submit} disabled={busy || !valid} className="btn-primary flex-1">
            {submitLabel}
          </button>
        </div>
        {onDelete && (
          <button onClick={remove} disabled={busy} className="mt-2 w-full py-2 text-sm text-red-400">
            Remove from log
          </button>
        )}
        {extra}
      </div>
    </div>
  );
}
