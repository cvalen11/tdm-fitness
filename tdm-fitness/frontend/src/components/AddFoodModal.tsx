import { useState } from "react";
import { X } from "lucide-react";
import { api } from "../lib/api";
import { Food } from "../lib/types";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function AddFoodModal({ isOpen, onClose }: Props) {
  const [formData, setFormData] = useState<Partial<Food>>({
    name: "",
    baseUnit: "g",
    servingSize: 100,
    calories: 0,
    protein: 0,
    fat: 0,
    carbs: 0,
    source: "custom",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCreate = async () => {
    setLoading(true);
    setError(null);
    try {
      await api.createFood(formData as Food);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create food");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-graphite-900 border border-graphite-700 rounded-xl p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-chalk-100">Add New Food</h2>
          <button onClick={onClose} className="text-chalk-500">
            <X size={24} />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded bg-red-900/20 border border-red-900/50 text-red-400 text-sm">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-chalk-500 mb-1">Name</label>
            <input
              className="w-full bg-graphite-800 border border-graphite-700 rounded-lg p-2 text-chalk-100"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-chalk-500 mb-1">Base Unit</label>
              <select
                className="w-full bg-graphite-800 border border-graphite-700 rounded-lg p-2 text-chalk-100"
                value={formData.baseUnit}
                onChange={(e) => setFormData({ ...formData, baseUnit: e.target.value as any })}
              >
                <option value="g">g</option>
                <option value="ml">ml</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-chalk-500 mb-1">Serving Size</label>
              <input
                type="number"
                className="w-full bg-graphite-800 border border-graphite-700 rounded-lg p-2 text-chalk-100"
                value={formData.servingSize}
                onChange={(e) => setFormData({ ...formData, servingSize: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-chalk-500 mb-1">Calories (kcal)</label>
              <input
                type="number"
                className="w-full bg-graphite-800 border border-graphite-700 rounded-lg p-2 text-chalk-100"
                value={formData.calories || 0}
                onChange={(e) => setFormData({ ...formData, calories: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-sm text-chalk-500 mb-1">Protein (g)</label>
              <input
                type="number"
                className="w-full bg-graphite-800 border border-graphite-700 rounded-lg p-2 text-chalk-100"
                value={formData.protein || 0}
                onChange={(e) => setFormData({ ...formData, protein: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-sm text-chalk-500 mb-1">Fat (g)</label>
              <input
                type="number"
                className="w-full bg-graphite-800 border border-graphite-700 rounded-lg p-2 text-chalk-100"
                value={formData.fat || 0}
                onChange={(e) => setFormData({ ...formData, fat: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-sm text-chalk-500 mb-1">Carbs (g)</label>
              <input
                type="number"
                className="w-full bg-graphite-800 border border-graphite-700 radius-lg p-2 text-chalk-100"
                value={formData.carbs || 0}
                onChange={(e) => setFormData({ ...formData, carbs: Number(e.target.value) })}
              />
            </div>
          </div>
          <button
            onClick={handleCreate}
            disabled={loading}
            className="w-full bg-iron-500 py-3 rounded-xl text-lg font-semibold text-graphite-950 disabled:opacity-50"
          >
            {loading ? "Adding..." : "Add to Library"}
          </button>
        </div>
      </div>
    </div>
  );
}
