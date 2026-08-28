const { foodSchema } = require('./dist/lib/validation.js');

// Test with existing valid food data
const existingFoods = [
  {
    name: "Chicken Breast",
    source: "custom",
    barcode: "1234567890123",
    baseUnit: "g",
    servingSize: 100,
    calories: 165,
    protein: 31,
    fat: 3.6,
    carbs: 0,
  },
  {
    name: "Apple",
    source: "custom",
    baseUnit: "g",
    servingSize: 100,
    calories: 52,
    protein: 0.3,
    fat: 0.2,
    carbs: 14,
  },
  {
    name: "Banana",
    source: "open_food_facts",
    baseUnit: "g",
    servingSize: 100,
    calories: 89,
    protein: 1.1,
    fat: 0.3,
    carbs: 22.8,
  },
];

let passed = 0;
let failed = 0;

existingFoods.forEach((food) => {
  const result = foodSchema.safeParse(food);
  if (result.success) {
    console.log(`✅ ${food.name} - Valid data passes`);
    passed++;
  } else {
    console.log(`❌ ${food.name} - Should have passed validation`);
    console.log(`   Errors: ${JSON.stringify(result.error?.errors)}`);
    failed++;
  }
});

console.log(`\n${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}