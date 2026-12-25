import { useState } from "react";
import { api } from "../../lib/api";
import type { Meal } from "../../lib/types";

const FIELDS = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g, optional" },
  { key: "carbs", label: "Carbs", unit: "g, optional" },
  { key: "fat", label: "Fat", unit: "g, optional" },
] as const;

type Key = (typeof FIELDS)[number]["key"];

/** Logs numbers without saving a food, e.g. for a meal out. */
export default function QuickAddForm({
  date,
  meal,
  onLogged,
}: {
  date: string;
  meal: Meal;
  onLogged: (name: string) => void;
}) {
  const [name, setName] = useState("");
  const [values, setValues] = useState<Record<Key, string>>({ calories: "", protein: "", carbs: "", fat: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const number = (k: Key) => (values[k].trim() === "" ? null : Number(values[k]));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const calories = number("calories");
    if (!calories || !(calories > 0)) return setError("Enter the calories.");
    setBusy(true);
    setError(null);
    try {
      const entry = await api.quickAdd({
        date,
        meal,
        name: name.trim(),
        calories,
        protein: number("protein"),
        carbs: number("carbs"),
        fat: number("fat"),
      });
      onLogged(entry.foodName);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't log that");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        <span className="field-label">Name (optional)</span>
        <input
          value={name}
          maxLength={200}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Burrito bowl"
          className="field"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map(({ key, label, unit }) => (
          <label key={key} className="block">
            <span className="field-label">
              {label} <span className="normal-case tracking-normal">({unit})</span>
            </span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={values[key]}
              onChange={(e) => setValues({ ...values, [key]: e.target.value })}
              className="field tabular"
            />
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-primary w-full">
        {busy ? "Adding…" : "Add"}
      </button>
    </form>
  );
}
