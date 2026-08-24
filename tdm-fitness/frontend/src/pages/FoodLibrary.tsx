import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { api } from "../lib/api";
import { Food } from "../lib/types";
import AddFoodModal from "../components/AddFoodModal";

export default function FoodLibrary() {
  const [foods, setFoods] = useState<Food[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const fetchFoods = async () => {
    setLoading(true);
    try {
      const data = await api.listFoods();
      setFoods(data);
    } catch (err) {
      console.error("Failed to fetch foods:", err);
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
      ) : (
        <div className="grid gap-4">
          {filteredFoods.map(food => (
            <div key={food.id} className="rounded-lg border border-graphite-700 bg-graphite-900 p-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-chalk-100">{food.name}</h3>
                  <p className="text-xs text-chalk-500">
                    {food.calories} kcal | {food.protein}g P | {food.fat}g F | {food.carbs}g C
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-iron-400 bg-iron-950 px-2 py-1 rounded">
                    {food.baseUnit}
                  </span>
                </div>
              </div>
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
