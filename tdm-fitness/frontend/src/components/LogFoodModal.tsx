import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { api } from "../lib/api";
import { Food } from "../lib/types";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function LogFoodModal({ isOpen, onClose }: Props) {
  const [foods, setFoods] = useState<Food[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedFood, setSelectedFood] = useState<Food | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [mealType, setMealType] = useState<"breakfast" | "lunch" | "dinner" | "snack" | "other">("lunch");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [quantityError, setQuantityError] = useState<string | null>(null);

  const fetchFoods = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listFoods();
      setFoods(data);
      // Deselect food on modal open
      setSelectedFood(null);
    } catch (err) {
      console.error("Failed to fetch foods for logging:", err);
      setError("Failed to load food list");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchFoods();
    }
  }, [isOpen]);

  const filteredFoods = foods.filter(f =>
    f.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleLog = async () => {
    if (selectedFood === null) return;
    if (Number(quantity) <= 0) {
      setQuantityError("Quantity must be greater than 0");
      return;
    }
    setLoading(true);
    setError(null);
    setQuantityError(null);
    try {
      await api.createEntry({
        foodId: selectedFood.id,
        quantity: Number(quantity),
        unit: selectedFood.baseUnit,
        mealType,
        notes,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log food");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-graphite-900 border border-graphite-700 rounded-xl p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-chalk-100">Log Food</h2>
          <button onClick={onClose} className="text-chalk-500">
            <X size={24} />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded bg-red-900/20 border border-red-900/50 text-red-400 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center text-chalk-500 py-8">Loading food list...</div>
        ) : filteredFoods.length === 0 ? (
          <div className="text-center text-chalk-500 py-8">
            <p className="mb-2">No foods found.</p>
            <p className="text-sm">Try a different search term or add new foods.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-chalk-500 mb-1">Search Food</label>
              <input
                className="w-full bg-graphite-800 border border-graphite-700 rounded-lg p-2 text-chalk-100"
                placeholder="Start typing to find food..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="max-h-40 overflow-y-auto border border-graphite-700 rounded-lg">
              {filteredFoods.map(f => (
                <button
                  key={f.id}
                  onClick={() => setSelectedFood(f)}
                  className={`w-full text-left p-2 text-sm flex justify-between items-center ${selectedFood?.id === f.id ? "bg-iron-500" : "bg-graphite-800"}`}
                >
                  <span className="font-medium">{f.name}</span>
                  {selectedFood?.id === f.id && (
                    <span className="text-xs bg-graphite-950 text-graphite-100 px-2 py-1 rounded">
                      Selected
                    </span>
                  )}
                </button>
              ))}
            </div>

            {selectedFood && (
              <div className="bg-graphite-800 border border-graphite-700 rounded-lg p-3">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-sm text-chalk-500">Selected Food</span>
                  <span className="text-sm font-semibold text-chalk-100">
                    {selectedFood.servingSize} {selectedFood.baseUnit}
                  </span>
                </div>
                <div className="text-xs text-chalk-500 mb-2">
                  {selectedFood.baseUnit === "g" && `${selectedFood.servingSize}g contains`}
                  {selectedFood.baseUnit === "ml" && `${selectedFood.servingSize}ml contains`}
                  {selectedFood.calories > 0 && `${selectedFood.calories} kcal`}
                  {selectedFood.protein > 0 && ` • ${selectedFood.protein}g protein`}
                  {selectedFood.fat > 0 && ` • ${selectedFood.fat}g fat`}
                  {selectedFood.carbs > 0 && ` • ${selectedFood.carbs}g carbs`}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-chalk-500 mb-1">Quantity</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  className={`w-full bg-graphite-800 border border-graphite-700 rounded-lg p-2 text-chalk-100 ${
                    quantityError ? "border-red-700" : ""
                  }`}
                  placeholder="0.1"
                  value={quantity}
                  onChange={(e) => {
                    const value = Number(e.target.value);
                    setQuantityError(value <= 0 ? "Quantity must be greater than 0" : null);
                    setQuantity(value);
                  }}
                />
                {quantityError && (
                  <p className="mt-1 text-xs text-red-400">{quantityError}</p>
                )}
              </div>
              <div>
                <label className="block text-sm text-chalk-500 mb-1">Meal Type</label>
                <select
                  className="w-full bg-graphite-800 border border-graphite-700 rounded-lg p-2 text-chalk-100"
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as "breakfast" | "lunch" | "dinner" | "snack" | "other")}
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snack">Snack</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm text-chalk-500 mb-1">Notes</label>
              <input
                className="w-full bg-graphite-800 border border-graphite-700 rounded-lg p-2 text-chalk-100"
                placeholder="Optional notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <button
              onClick={handleLog}
              disabled={loading || selectedFood === null || Number(quantity) <= 0}
              className="w-full bg-iron-500 py-3 rounded-xl text-lg font-semibold text-graphite-950 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Logging..." : "Add to Log"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
