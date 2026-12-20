import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "../lib/api";
import type { NutritionGoals as Goals } from "../lib/types";

const FIELDS: { key: keyof Goals; label: string; unit: string }[] = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
  { key: "fiber", label: "Fiber", unit: "g" },
];

/** Daily calorie/macro targets. Leave a field empty for "no target". */
export default function NutritionGoals() {
  const navigate = useNavigate();
  const [values, setValues] = useState<Record<keyof Goals, string> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .nutritionGoals()
      .then((g) =>
        setValues(
          Object.fromEntries(FIELDS.map(({ key }) => [key, g[key] === null ? "" : String(g[key])])) as Record<
            keyof Goals,
            string
          >
        )
      )
      .catch((e) => setError(e.message));
  }, []);

  // Calories implied by the macro targets (4/4/9 kcal per gram).
  const n = (k: keyof Goals) => (values && values[k].trim() !== "" ? Number(values[k]) : null);
  const p = n("protein"), c = n("carbs"), f = n("fat");
  const macroCalories = p !== null && c !== null && f !== null ? p * 4 + c * 4 + f * 9 : null;

  async function save() {
    if (!values) return;
    const body = {} as Goals;
    for (const { key, label } of FIELDS) {
      const v = n(key);
      if (v !== null && (!Number.isFinite(v) || v < 0)) return setError(`${label} must be 0 or more.`);
      body[key] = v === null ? null : Math.round(v);
    }
    setSaving(true);
    setError(null);
    try {
      await api.saveNutritionGoals(body);
      navigate("/food");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save goals");
      setSaving(false);
    }
  }

  return (
    <div className="p-4 pb-24">
      <button onClick={() => navigate(-1)} className="mb-4 flex items-center gap-1 text-chalk-500">
        <ArrowLeft size={18} />
        Back
      </button>
      <h1 className="text-xl font-bold text-chalk-100">Daily goals</h1>
      <p className="mb-5 text-sm text-chalk-500">Leave a field empty if you don't want a target for it.</p>

      {!values && !error && <p className="text-chalk-500">Loading…</p>}
      {values && (
        <div className="space-y-3">
          {FIELDS.map(({ key, label, unit }) => (
            <label key={key} className="flex items-center gap-3">
              <span className="w-20 text-chalk-300">{label}</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={values[key]}
                onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                className="field flex-1 tabular"
              />
              <span className="w-8 text-sm text-chalk-500">{unit}</span>
            </label>
          ))}
          {macroCalories !== null && (
            <p className="text-xs text-chalk-500">
              Your protein, carbs and fat targets add up to about {Math.round(macroCalories)} kcal.
            </p>
          )}
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      {values && (
        <button onClick={save} disabled={saving} className="btn-primary mt-6 w-full">
          {saving ? "Saving…" : "Save goals"}
        </button>
      )}
    </div>
  );
}
