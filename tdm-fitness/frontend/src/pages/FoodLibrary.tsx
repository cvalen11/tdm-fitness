import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { Food } from "../lib/types";
import AddFoodModal from "../components/AddFoodModal";

export default function FoodLibrary() {
  const [foods, setFoods] = useState<Food[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const fetchFoods = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listFoods();
      setFoods(data);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to fetch foods. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  // Initial load
  fetchFoods();

  const filteredFoods = foods.filter(f =>
    f.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    f.barcode?.includes(searchTerm)
  );

  return (
    <div className="p-4 pb-24">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-xl font-bold text-chalk-100">Food Library</h1>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-iron-500 rounded-lg text-graphite-900 font-bold"
        >
          <Plus size={20} />
          Add Food
        </button>
      </div>

      <div className="relative mb-6">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search className="h-5 w-5 text-chalk-500" />
        </div>
        <input
          type="text"
          placeholder="Search by name or barcode..."
          className="block w-full pl-10 pr-3 py-2 bg-graphite-900 border border-graphite-700 rounded-lg text-chalk-100 placeholder:text-chalk-500"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="text-center text-chalk-500">Loading library...</div>
      ) : error ? (
        <div className="text-center text-red-400 py-10">
          <p className="font-medium mb-2">Unable to load food library</p>
          <p className="text-sm">{error}</p>
          <button
            onClick={fetchFoods}
            className="mt-4 text-iron-400 hover:text-iron-300 underline"
          >
            Try Again
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredFoods.map(food => (
            <div key={food.id} className="rounded-lg border border-graphite-700 bg-graphite-900 p-4">
              <div className="flex justify-between items-start mb-3">
                <div className="flex-1">
                  <h3 className="font-bold text-chalk-100">{food.name}</h3>
                  <p className="text-xs text-chalk-500">
                    {food.calories} kcal | {food.protein}g P | {food.fat}g F | {food.carbs}g C
                  </p>
                  <p className="text-xs text-chalk-500 mt-1">
                    Serving: {food.servingSize} {food.baseUnit}{food.servingDescription ? ` (${food.servingDescription})` : ''}
                  </p>
                  {food.barcode && (
                    <p className="text-xs text-iron-400 mt-1">
                      Barcode: {food.barcode}
                    </p>
                  )}
                </div>
              </div>
              <button
                onClick={() => {
                  const modal = document.getElementById('log-food-modal');
                  if (modal) {
                    const logBtn = modal.querySelector('button');
                    if (logBtn) {
                      logBtn.click();
                    }
                  }
                }}
                className="w-full mt-2 bg-iron-500 py-2 rounded text-sm font-semibold text-graphite-950 hover:bg-iron-600 transition-colors"
              >
                Add to Log
              </button>
            </div>
          ))}
          {filteredFoods.length === 0 && (
            <div className="text-center text-chalk-500 py-10">No foods found.</div>
          )}
        </div>
      )}
      <AddFoodModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />
    </div>
  );
}
