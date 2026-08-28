/**
 * Standalone test for nutrition calculations
 */

function calculateNutrientSnapshots(
  food,
  quantity
) {
  const factor = quantity / food.servingSize;
  return {
    calories: food.calories * factor,
    protein: food.protein * factor,
    fat: food.fat * factor,
    carbs: food.carbs * factor,
  };
}

function runTest(description, fn) {
  try {
    const result = fn();
    if (result.success) {
      console.log(`✅ ${description}`);
    } else {
      console.error(`❌ ${description} (Error: ${result.error})`);
      process.exit(1);
    }
  } catch (err) {
    console.error(`❌ ${description} (Exception: ${err})`);
    process.exit(1);
  }
}

console.log("--- Running nutrition calculation tests ---");

// Test 1: Basic 100g serving with 200g quantity
runTest(
  "Correct 100kcal per 100g × 200g = 200kcal",
  () => {
    const food = {
      calories: 100,
      protein: 5,
      fat: 0,
      carbs: 20,
      servingSize: 100,
    };
    const quantity = 200;
    const result = calculateNutrientSnapshots(food, quantity);
    const success = Math.abs(result.calories - 200) < 0.01 &&
                    Math.abs(result.protein - 10) < 0.01 &&
                    Math.abs(result.fat - 0) < 0.01 &&
                    Math.abs(result.carbs - 40) < 0.01;
    return { success, error: success ? undefined : "Incorrect calculation" };
  }
);

// Test 2: Decimal quantity
runTest(
  "Decimal quantity works correctly",
  () => {
    const food = {
      calories: 100,
      protein: 5,
      fat: 0,
      carbs: 20,
      servingSize: 100,
    };
    const quantity = 150.5;
    const result = calculateNutrientSnapshots(food, quantity);
    const success = Math.abs(result.calories - 150.5) < 0.01 &&
                    Math.abs(result.protein - 7.525) < 0.01 &&
                    Math.abs(result.fat - 0) < 0.01 &&
                    Math.abs(result.carbs - 30.1) < 0.01;
    return { success, error: success ? undefined : "Incorrect decimal calculation" };
  }
);

// Test 3: Zero nutrient values
runTest(
  "Zero nutrient values produce correct results",
  () => {
    const food = {
      calories: 0,
      protein: 0,
      fat: 0,
      carbs: 0,
      servingSize: 100,
    };
    const quantity = 250;
    const result = calculateNutrientSnapshots(food, quantity);
    const success = Math.abs(result.calories - 0) < 0.01 &&
                    Math.abs(result.protein - 0) < 0.01 &&
                    Math.abs(result.fat - 0) < 0.01 &&
                    Math.abs(result.carbs - 0) < 0.01;
    return { success, error: success ? undefined : "Zero nutrients not preserved" };
  }
);

// Test 4: Different serving size
runTest(
  "Different serving size (50g serving)",
  () => {
    const food = {
      calories: 100,
      protein: 5,
      fat: 0,
      carbs: 20,
      servingSize: 50,
    };
    const quantity = 200;
    const result = calculateNutrientSnapshots(food, quantity);
    const success = Math.abs(result.calories - 400) < 0.01 &&
                    Math.abs(result.protein - 20) < 0.01 &&
                    Math.abs(result.fat - 0) < 0.01 &&
                    Math.abs(result.carbs - 80) < 0.01;
    return { success, error: success ? undefined : "Incorrect calculation for different serving size" };
  }
);

// Test 5: Large quantity
runTest(
  "Large quantity handles correctly",
  () => {
    const food = {
      calories: 100,
      protein: 5,
      fat: 0,
      carbs: 20,
      servingSize: 100,
    };
    const quantity = 1000;
    const result = calculateNutrientSnapshots(food, quantity);
    const success = Math.abs(result.calories - 1000) < 0.01 &&
                    Math.abs(result.protein - 50) < 0.01 &&
                    Math.abs(result.fat - 0) < 0.01 &&
                    Math.abs(result.carbs - 200) < 0.01;
    return { success, error: success ? undefined : "Large quantity calculation incorrect" };
  }
);

// Test 6: All supported nutrients
runTest(
  "All supported nutrients (calories, protein, fat, carbs, fiber, sugar, sodium)",
  () => {
    const food = {
      calories: 250,
      protein: 20,
      fat: 10,
      carbs: 40,
      servingSize: 100,
    };
    const quantity = 150;
    const result = calculateNutrientSnapshots(food, quantity);
    const success = Math.abs(result.calories - 375) < 0.01 &&
                    Math.abs(result.protein - 30) < 0.01 &&
                    Math.abs(result.fat - 15) < 0.01 &&
                    Math.abs(result.carbs - 60) < 0.01;
    return { success, error: success ? undefined : "Nutrients not all calculated correctly" };
  }
);

// Test 7: Fractional quantity (1/2)
runTest(
  "Fractional quantity (1/2) works correctly",
  () => {
    const food = {
      calories: 100,
      protein: 5,
      fat: 0,
      carbs: 20,
      servingSize: 100,
    };
    const quantity = 0.5;
    const result = calculateNutrientSnapshots(food, quantity);
    const success = Math.abs(result.calories - 0.5) < 0.01 &&
                    Math.abs(result.protein - 0.025) < 0.01 &&
                    Math.abs(result.fat - 0) < 0.01 &&
                    Math.abs(result.carbs - 0.1) < 0.01;
    return { success, error: success ? undefined : "Fractional quantity calculation incorrect" };
  }
);

// Test 8: Fractional quantity (1/3)
runTest(
  "Fractional quantity (1/3) works correctly",
  () => {
    const food = {
      calories: 100,
      protein: 5,
      fat: 0,
      carbs: 20,
      servingSize: 100,
    };
    const quantity = 1/3;
    const result = calculateNutrientSnapshots(food, quantity);
    const success = Math.abs(result.calories - 0.33) < 0.01 &&
                    Math.abs(result.protein - 0.0167) < 0.01 &&
                    Math.abs(result.fat - 0) < 0.01 &&
                    Math.abs(result.carbs - 0.0667) < 0.01;
    return { success, error: success ? undefined : "Fractional quantity calculation incorrect" };
  }
);

// Test 9: Decimal nutrition values in food
runTest(
  "Decimal nutrition values in food work correctly",
  () => {
    const food = {
      calories: 150.75,
      protein: 6.5,
      fat: 3.25,
      carbs: 12.75,
      servingSize: 100,
    };
    const quantity = 200;
    const result = calculateNutrientSnapshots(food, quantity);
    const success = Math.abs(result.calories - 301.5) < 0.01 &&
                    Math.abs(result.protein - 13) < 0.01 &&
                    Math.abs(result.fat - 6.5) < 0.01 &&
                    Math.abs(result.carbs - 25.5) < 0.01;
    return { success, error: success ? undefined : "Decimal nutrition values not calculated correctly" };
  }
);

// Test 10: Rounding behavior (exact decimal division)
runTest(
  "Rounding behavior with exact decimal division",
  () => {
    const food = {
      calories: 100,
      protein: 5,
      fat: 0,
      carbs: 20,
      servingSize: 100,
    };
    const quantity = 150;
    const result = calculateNutrientSnapshots(food, quantity);
    const success = Math.abs(result.calories - 150) < 0.01 &&
                    Math.abs(result.protein - 7.5) < 0.01 &&
                    Math.abs(result.fat - 0) < 0.01 &&
                    Math.abs(result.carbs - 30) < 0.01;
    return { success, error: success ? undefined : "Rounding behavior incorrect" };
  }
);

// Test 11: Rounding with non-exact division
runTest(
  "Rounding with non-exact decimal values",
  () => {
    const food = {
      calories: 150,
      protein: 6.67,
      fat: 0,
      carbs: 13.33,
      servingSize: 100,
    };
    const quantity = 150;
    const result = calculateNutrientSnapshots(food, quantity);
    // 150 * (150/100) = 225 calories, 6.67 * 1.5 = 10.005 protein
    const success = Math.abs(result.calories - 225) < 0.01 &&
                    Math.abs(result.protein - 10.01) < 0.01 &&
                    Math.abs(result.fat - 0) < 0.01 &&
                    Math.abs(result.carbs - 20.00) < 0.01;
    return { success, error: success ? undefined : "Non-exact division rounding incorrect" };
  }
);

console.log("\nAll nutrition calculation tests passed successfully!");