import { useState } from "react";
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
  const [selectedFoodId, setSelectedFoodId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [mealType, setMealType] = useState("lunch");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const fetchFoods = async () => {
    try {
      const data = await api.listFoods();
      setFoods(data);
    } catch (err) {
      console.error("Failed to fetch foods for logging:", err);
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
    if (selectedFoodId === null) return;
    setLoading(true);
    setError(null);
    try {
      await api.createEntry({
        foodId: selectedFoodId,
        quantity: Number(quantity),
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
                onClick={() => setSelectedFoodId(f.id)}
                className={`w-full text-left p-2 text-sm ${selectedFoodId === f.id ? "bg-iron-500" : "bg-graphite-800"}`}
              >
                {f.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-chalk-500 mb-1">Quantity</label>
              <input
                type="number"
                className="w-full bg-graphite-800 border border-graphite-700 rounded-lg p-2 text-chalk-100"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="block text-sm text-chalk-500 mb-1">Meal Type</label>
              <select
                className="w-full bg-graphite-800 border border-graphite-700 rounded-lg p-2 text-chalk-100"
                value={mealType}
                onChange={(e) => setMealType(e.target.value)}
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
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button
            onClick={handleLog}
            disabled={loading || selectedFoodId === null}
            className="w-full bg-iron-500 py-3 rounded-xl text-lg font-semibold text-graphite-950 disabled:opacity-50"
          >
            {loading ? "Logging..." : "Add to Log"}
          </button>
        </div>
      </div>
    </div>
  );
}
