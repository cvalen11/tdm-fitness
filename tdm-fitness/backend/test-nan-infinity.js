import { foodSchema } from './dist/lib/validation.js';

const testCases = [
  { name: "NaN calories", data: { name: "Test", calories: NaN, baseUnit: "g", servingSize: 100 } },
  { name: "Infinity calories", data: { name: "Test", calories: Infinity, baseUnit: "g", servingSize: 100 } },
  { name: "NaN servingSize", data: { name: "Test", calories: 50, baseUnit: "g", servingSize: NaN } },
  { name: "Infinity servingSize", data: { name: "Test", calories: 50, baseUnit: "g", servingSize: Infinity } },
  { name: "NaN protein", data: { name: "Test", protein: NaN, baseUnit: "g", servingSize: 100 } },
  { name: "NaN fat", data: { name: "Test", fat: NaN, baseUnit: "g", servingSize: 100 } },
  { name: "NaN carbs", data: { name: "Test", carbs: NaN, baseUnit: "g", servingSize: 100 } },
];

let passed = 0;
let failed = 0;

testCases.forEach(({ name, data }) => {
  const result = foodSchema.safeParse(data);
  if (!result.success) {
    console.log(`✅ ${name} - Correctly rejected`);
    passed++;
  } else {
    console.log(`❌ ${name} - Should have been rejected`);
    failed++;
  }
});

console.log(`\n${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}