export type Food = {
  id: number;
  name: string;
  source: "custom" | "open_food_facts";
  barcode: string | null;
  baseUnit: "g" | "ml";
  servingSize: number;
  servingDescription: string | null;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  createdAt: string;
};

export type FoodEntry = {
  id: number;
  foodId: number;
  quantity: number;
  unit: string;
  mealType: "breakfast" | "lunch" | "dinner" | "snack" | "other";
  notes: string | null;
  timestamp: string;
};

export type NutritionGoals = {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
};

export type BarcodeResult = {
  source: "local" | "open_food_facts";
  data: Food;
};
