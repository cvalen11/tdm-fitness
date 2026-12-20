import { useState } from "react";
import { Star, AlertTriangle } from "lucide-react";
import { api } from "../../lib/api";
import type { Food, FoodInput } from "../../lib/types";
import ConfirmDialog from "../ConfirmDialog";

type Props = {
  /** Starting values: a draft from a scan/search, an existing food, or blanks. */
  initial: Partial<FoodInput>;
  /** Set when editing a saved food; otherwise Save creates a new one. */
  foodId?: number;
  /** Shown above the form, e.g. "Check these facts against the label". */
  notice?: string;
  saveLabel?: string;
  onSaved: (food: Food) => void;
  onDeleted?: () => void;
};

type NumField = "servingGrams" | "calories" | "protein" | "carbs" | "fat" | "fiber" | "sugar";

const toText = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

/** Create or edit a saved food. All nutrition facts are per serving. */
export default function FoodForm({ initial, foodId, notice, saveLabel, onSaved, onDeleted }: Props) {
  const [name, setName] = useState(initial.name ?? "");
  const [brand, setBrand] = useState(initial.brand ?? "");
  const [barcode, setBarcode] = useState(initial.barcode ?? "");
  const [servingLabel, setServingLabel] = useState(
    initial.servingLabel && initial.servingLabel !== "1 serving" ? initial.servingLabel : ""
  );
  const [nums, setNums] = useState<Record<NumField, string>>({
    servingGrams: toText(initial.servingGrams),
    calories: toText(initial.calories),
    protein: toText(initial.protein),
    carbs: toText(initial.carbs),
    fat: toText(initial.fat),
    fiber: toText(initial.fiber),
    sugar: toText(initial.sugar),
  });
  const [isFavorite, setIsFavorite] = useState(initial.isFavorite ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const setNum = (k: NumField, v: string) => setNums((prev) => ({ ...prev, [k]: v }));
  const parsed = (k: NumField): number | null => (nums[k].trim() === "" ? null : Number(nums[k]));

  async function save() {
    setError(null);
    if (!name.trim()) return setError("Give the food a name.");
    const calories = parsed("calories");
    if (calories === null || Number.isNaN(calories)) return setError("Calories are required.");
    for (const k of Object.keys(nums) as NumField[]) {
      const v = parsed(k);
      if (v !== null && (Number.isNaN(v) || v < 0)) return setError("Numbers must be 0 or more.");
    }
    if (parsed("servingGrams") === 0) return setError("Serving weight must be more than 0, or empty.");
    if (barcode.trim() && !/^\d{6,32}$/.test(barcode.trim())) {
      return setError("Barcode must be digits only (6-32).");
    }

    const body: FoodInput = {
      name: name.trim(),
      brand: brand.trim() || null,
      barcode: barcode.trim() || null,
      source: initial.source ?? "manual",
      servingLabel: servingLabel.trim() || "1 serving",
      servingGrams: parsed("servingGrams"),
      calories,
      protein: parsed("protein") ?? 0,
      carbs: parsed("carbs") ?? 0,
      fat: parsed("fat") ?? 0,
      fiber: parsed("fiber"),
      sugar: parsed("sugar"),
      isFavorite,
    };

    setSaving(true);
    try {
      const food = foodId ? await api.updateFood(foodId, body) : await api.createFood(body);
      onSaved(food);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the food");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!foodId) return;
    await api.deleteFood(foodId);
    setConfirmDelete(false);
    onDeleted?.();
  }

  const numInput = (k: NumField, label: string, unit: string, placeholder = "") => (
    <label className="block">
      <span className="field-label">
        {label} <span className="normal-case tracking-normal">({unit})</span>
      </span>
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        value={nums[k]}
        onChange={(e) => setNum(k, e.target.value)}
        placeholder={placeholder}
        className="field tabular"
      />
    </label>
  );

  return (
    <div className="space-y-4">
      {notice && (
        <p className="flex gap-2 rounded-lg bg-graphite-800 px-3 py-2 text-sm text-pr">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          {notice}
        </p>
      )}

      <div className="flex items-end gap-2">
        <label className="block flex-1">
          <span className="field-label">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="field" placeholder="e.g. Greek yogurt" />
        </label>
        <button
          onClick={() => setIsFavorite((v) => !v)}
          className="mb-0.5 rounded-lg border border-graphite-700 p-2.5"
          aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
        >
          <Star size={20} className={isFavorite ? "fill-pr text-pr" : "text-chalk-500"} />
        </button>
      </div>

      <label className="block">
        <span className="field-label">Brand (optional)</span>
        <input value={brand} onChange={(e) => setBrand(e.target.value)} className="field" />
      </label>

      <div className="rounded-xl border border-graphite-700 p-3">
        <p className="mb-2 text-sm font-medium text-chalk-300">Serving size (as on the label)</p>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="field-label">Serving</span>
            <input
              value={servingLabel}
              onChange={(e) => setServingLabel(e.target.value)}
              placeholder="1 serving"
              className="field"
            />
          </label>
          {numInput("servingGrams", "Weight", "g", "optional")}
        </div>
        <p className="mt-2 text-xs text-chalk-500">
          e.g. "2 tbsp" and 32 g. The weight lets you log this food in grams.
        </p>
      </div>

      <div className="rounded-xl border border-graphite-700 p-3">
        <p className="mb-2 text-sm font-medium text-chalk-300">Nutrition facts per serving</p>
        <div className="grid grid-cols-2 gap-3">
          {numInput("calories", "Calories", "kcal")}
          {numInput("protein", "Protein", "g")}
          {numInput("carbs", "Carbs", "g")}
          {numInput("fat", "Fat", "g")}
          {numInput("fiber", "Fiber", "g", "optional")}
          {numInput("sugar", "Sugar", "g", "optional")}
        </div>
      </div>

      <label className="block">
        <span className="field-label">Barcode (optional)</span>
        <input
          value={barcode}
          onChange={(e) => setBarcode(e.target.value.replace(/\D/g, ""))}
          inputMode="numeric"
          className="field tabular"
        />
      </label>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <button onClick={save} disabled={saving} className="btn-primary w-full">
        {saving ? "Saving…" : saveLabel ?? (foodId ? "Save changes" : "Save food")}
      </button>

      {foodId && onDeleted && (
        <button onClick={() => setConfirmDelete(true)} className="w-full py-2 text-sm text-red-400">
          Delete this food
        </button>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this food?"
        message="It's removed from your saved foods. Days you already logged it on keep their numbers."
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
