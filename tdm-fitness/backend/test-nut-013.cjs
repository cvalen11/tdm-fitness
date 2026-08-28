/**
 * Test Food Entry API - NUT-013
 * Tests:
 * - Valid creation
 * - Invalid food ID
 * - Invalid quantity
 * - Calculation correctness
 * - Nutrient snapshots
 * - Timestamps
 * - Duplicate submission behavior
 */

async function testNut013() {
  const baseUrl = 'http://localhost:4000/api/nutrition';
  let passed = 0;
  let total = 0;

  // Helper to test and report
  async function test(name, testFn) {
    total++;
    console.log(`\nTest ${total}: ${name}`);
    try {
      await testFn();
      passed++;
      console.log('✅ PASSED');
    } catch (err) {
      console.error('❌ FAILED:', err.message);
      process.exit(1);
    }
  }

  // Test 1: Valid creation
  await test('Valid food entry creation succeeds', async () => {
    // Create a test food first
    const foodResponse = await fetch(`${baseUrl}/foods`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Food for Valid Creation',
        source: 'custom',
        barcode: '9876543210987',
        baseUnit: 'g',
        servingSize: 100,
        calories: 200,
        protein: 20,
        fat: 10,
        carbs: 30,
        servingDescription: '100g'
      })
    });

    if (!foodResponse.ok) {
      throw new Error('Failed to create test food: ' + await foodResponse.text());
    }

    const food = await foodResponse.json();

    // Create a valid food entry
    const entryResponse = await fetch(`${baseUrl}/entries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        foodId: food.id,
        quantity: 100,
        unit: 'g',
        mealType: 'lunch'
      })
    });

    if (!entryResponse.ok) {
      throw new Error('Valid entry creation failed: ' + await entryResponse.text());
    }

    const entry = await entryResponse.json();

    // Verify entry was created
    if (!entry.id) {
      throw new Error('Entry missing id field');
    }

    // Verify nutrient snapshots
    if (!entry.snapshotCalories || !entry.snapshotProtein || !entry.snapshotFat || !entry.snapshotCarbs) {
      throw new Error('Missing nutrient snapshot fields');
    }

    // Verify timestamp
    if (!entry.timestamp) {
      throw new Error('Missing timestamp field');
    }

    // Verify correct calculations (200 cal per 100g, 100g × 100 = 200 cal)
    const expectedCalories = 200;
    const actualCalories = Number(entry.snapshotCalories);
    if (Math.abs(actualCalories - expectedCalories) > 0.01) {
      throw new Error(`Expected ${expectedCalories} kcal, got ${actualCalories}`);
    }

    // Verify protein (20 per 100g, 100g × 100 = 20g)
    const expectedProtein = 20;
    const actualProtein = Number(entry.snapshotProtein);
    if (Math.abs(actualProtein - expectedProtein) > 0.01) {
      throw new Error(`Expected ${expectedProtein}g protein, got ${actualProtein}g`);
    }

    console.log('  - Entry created with ID:', entry.id);
    console.log('  - Snapshot calories:', entry.snapshotCalories);
    console.log('  - Snapshot protein:', entry.snapshotProtein);
    console.log('  - Snapshot fat:', entry.snapshotFat);
    console.log('  - Snapshot carbs:', entry.snapshotCarbs);
    console.log('  - Timestamp:', entry.timestamp);
  });

  // Test 2: Invalid food ID
  await test('Invalid food ID returns 404', async () => {
    const entryResponse = await fetch(`${baseUrl}/entries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        foodId: 999999, // Non-existent food
        quantity: 100,
        unit: 'g',
        mealType: 'lunch'
      })
    });

    if (entryResponse.ok) {
      throw new Error('Should have rejected invalid food ID with 404');
    }

    if (entryResponse.status !== 404) {
      throw new Error(`Expected 404, got ${entryResponse.status}`);
    }

    const error = await entryResponse.json();
    if (error.error !== 'Food not found') {
      throw new Error('Wrong error message: ' + error.error);
    }

    console.log('  - Correctly rejected with 404');
  });

  // Test 3: Invalid quantity (0)
  await test('Invalid quantity (0) returns 400', async () => {
    const foodResponse = await fetch(`${baseUrl}/foods`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Food for Invalid Quantity',
        source: 'custom',
        barcode: '1111111111111',
        baseUnit: 'g',
        servingSize: 100,
        calories: 200,
        protein: 20,
        fat: 10,
        carbs: 30,
        servingDescription: '100g'
      })
    });

    if (!foodResponse.ok) {
      throw new Error('Failed to create test food: ' + await foodResponse.text());
    }

    const food = await foodResponse.json();

    const entryResponse = await fetch(`${baseUrl}/entries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        foodId: food.id,
        quantity: 0, // Invalid quantity
        unit: 'g',
        mealType: 'lunch'
      })
    });

    if (entryResponse.ok) {
      throw new Error('Should have rejected quantity of 0 with 400');
    }

    if (entryResponse.status !== 400) {
      throw new Error(`Expected 400, got ${entryResponse.status}`);
    }

    console.log('  - Correctly rejected with 400');
  });

  // Test 4: Invalid quantity (negative)
  await test('Invalid quantity (negative) returns 400', async () => {
    const foodResponse = await fetch(`${baseUrl}/foods`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Food for Negative Quantity',
        source: 'custom',
        barcode: '2222222222222',
        baseUnit: 'g',
        servingSize: 100,
        calories: 200,
        protein: 20,
        fat: 10,
        carbs: 30,
        servingDescription: '100g'
      })
    });

    if (!foodResponse.ok) {
      throw new Error('Failed to create test food: ' + await foodResponse.text());
    }

    const food = await foodResponse.json();

    const entryResponse = await fetch(`${baseUrl}/entries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        foodId: food.id,
        quantity: -50, // Invalid negative quantity
        unit: 'g',
        mealType: 'lunch'
      })
    });

    if (entryResponse.ok) {
      throw new Error('Should have rejected negative quantity with 400');
    }

    if (entryResponse.status !== 400) {
      throw new Error(`Expected 400, got ${entryResponse.status}`);
    }

    console.log('  - Correctly rejected with 400');
  });

  // Test 5: Calculation correctness
  await test('Nutrient calculations are mathematically correct', async () => {
    const foodResponse = await fetch(`${baseUrl}/foods`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Food for Calculation',
        source: 'custom',
        barcode: '3333333333333',
        baseUnit: 'g',
        servingSize: 100,
        calories: 300,
        protein: 25,
        fat: 15,
        carbs: 40,
        servingDescription: '100g'
      })
    });

    if (!foodResponse.ok) {
      throw new Error('Failed to create test food: ' + await foodResponse.text());
    }

    const food = await foodResponse.json();

    // Test with 200g (should be 600 cal, 50g protein, 30g fat, 80g carbs)
    // 300 cal per 100g × 200 = 600 cal
    const entryResponse = await fetch(`${baseUrl}/entries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        foodId: food.id,
        quantity: 200,
        unit: 'g',
        mealType: 'breakfast'
      })
    });

    if (!entryResponse.ok) {
      throw new Error('Calculation test failed: ' + await entryResponse.text());
    }

    const entry = await entryResponse.json();

    // Verify calculations
    const expectedCalories = 600;
    const actualCalories = Number(entry.snapshotCalories);

    if (Math.abs(actualCalories - expectedCalories) > 0.01) {
      throw new Error(`Calories: expected ${expectedCalories}, got ${actualCalories}`);
    }

    const expectedProtein = 50;
    const actualProtein = Number(entry.snapshotProtein);

    if (Math.abs(actualProtein - expectedProtein) > 0.01) {
      throw new Error(`Protein: expected ${expectedProtein}g, got ${actualProtein}g`);
    }

    const expectedFat = 30;
    const actualFat = Number(entry.snapshotFat);

    if (Math.abs(actualFat - expectedFat) > 0.01) {
      throw new Error(`Fat: expected ${expectedFat}g, got ${actualFat}g`);
    }

    const expectedCarbs = 80;
    const actualCarbs = Number(entry.snapshotCarbs);

    if (Math.abs(actualCarbs - expectedCarbs) > 0.01) {
      throw new Error(`Carbs: expected ${expectedCarbs}g, got ${actualCarbs}g`);
    }

    console.log('  - 100g → 200g scaling correct');
    console.log('  - Calculations verified');
  });

  // Test 6: Nutrient snapshots stored correctly
  await test('Nutrient snapshots are stored in database', async () => {
    const foodResponse = await fetch(`${baseUrl}/foods`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Food for Snapshots',
        source: 'custom',
        barcode: '4444444444444',
        baseUnit: 'g',
        servingSize: 100,
        calories: 400,
        protein: 30,
        fat: 20,
        carbs: 50,
        servingDescription: '100g'
      })
    });

    if (!foodResponse.ok) {
      throw new Error('Failed to create test food: ' + await foodResponse.text());
    }

    const food = await foodResponse.json();

    const entryResponse = await fetch(`${baseUrl}/entries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        foodId: food.id,
        quantity: 150,
        unit: 'g',
        mealType: 'dinner'
      })
    });

    if (!entryResponse.ok) {
      throw new Error('Snapshot test failed: ' + await entryResponse.text());
    }

    const entry = await entryResponse.json();

    // Verify snapshots are stored as strings in database
    if (typeof entry.snapshotCalories !== 'string' ||
        typeof entry.snapshotProtein !== 'string' ||
        typeof entry.snapshotFat !== 'string' ||
        typeof entry.snapshotCarbs !== 'string') {
      throw new Error('Snapshots should be stored as strings in database');
    }

    // Verify numeric values are correct
    const calories = Number(entry.snapshotCalories);
    const protein = Number(entry.snapshotProtein);
    const fat = Number(entry.snapshotFat);
    const carbs = Number(entry.snapshotCarbs);

    if (Math.abs(calories - 600) > 0.01) {
      throw new Error(`Expected 600 kcal, got ${calories}`);
    }

    if (Math.abs(protein - 45) > 0.01) {
      throw new Error(`Expected 45g protein, got ${protein}g`);
    }

    if (Math.abs(fat - 30) > 0.01) {
      throw new Error(`Expected 30g fat, got ${fat}g`);
    }

    if (Math.abs(carbs - 75) > 0.01) {
      throw new Error(`Expected 75g carbs, got ${carbs}g`);
    }

    console.log('  - Snapshots stored correctly as strings');
    console.log('  - Values verified');
  });

  // Test 7: Timestamps recorded correctly
  await test('Timestamps are recorded correctly', async () => {
    const foodResponse = await fetch(`${baseUrl}/foods`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Food for Timestamps',
        source: 'custom',
        barcode: '5555555555555',
        baseUnit: 'g',
        servingSize: 100,
        calories: 250,
        protein: 22,
        fat: 12,
        carbs: 28,
        servingDescription: '100g'
      })
    });

    if (!foodResponse.ok) {
      throw new Error('Failed to create test food: ' + await foodResponse.text());
    }

    const food = await foodResponse.json();

    const entryResponse = await fetch(`${baseUrl}/entries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        foodId: food.id,
        quantity: 100,
        unit: 'g',
        mealType: 'snack'
      })
    });

    if (!entryResponse.ok) {
      throw new Error('Timestamp test failed: ' + await entryResponse.text());
    }

    const entry = await entryResponse.json();

    // Verify timestamp is present and is a recent date
    if (!entry.timestamp) {
      throw new Error('Timestamp field is missing');
    }

    const timestamp = new Date(entry.timestamp);
    const now = new Date();

    // Timestamp should be within last 60 seconds
    const diffMs = Math.abs(now.getTime() - timestamp.getTime());
    const diffSeconds = diffMs / 1000;

    if (diffSeconds > 60) {
      throw new Error(`Timestamp is too old: ${diffSeconds.toFixed(2)} seconds ago`);
    }

    console.log('  - Timestamp recorded:', entry.timestamp);
    console.log('  - Recent within 60 seconds');
  });

  // Test 8: Duplicate submission behavior
  await test('Duplicate submission is prevented', async () => {
    const foodResponse = await fetch(`${baseUrl}/foods`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Food for Duplicates',
        source: 'custom',
        barcode: '6666666666666',
        baseUnit: 'g',
        servingSize: 100,
        calories: 180,
        protein: 18,
        fat: 9,
        carbs: 27,
        servingDescription: '100g'
      })
    });

    if (!foodResponse.ok) {
      throw new Error('Failed to create test food: ' + await foodResponse.text());
    }

    const food = await foodResponse.json();

    // Create first entry
    const entry1Response = await fetch(`${baseUrl}/entries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        foodId: food.id,
        quantity: 100,
        unit: 'g',
        mealType: 'lunch'
      })
    });

    if (!entry1Response.ok) {
      throw new Error('First entry creation failed: ' + await entry1Response.text());
    }

    const entry1 = await entry1Response.json();

    // Attempt duplicate entry with same food, quantity, unit, meal type
    const entry2Response = await fetch(`${baseUrl}/entries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        foodId: food.id,
        quantity: 100,
        unit: 'g',
        mealType: 'lunch'
      })
    });

    if (entry2Response.ok) {
      throw new Error('Duplicate entry was created! This should have been prevented.');
    }

    if (entry2Response.status !== 400) {
      throw new Error(`Expected 400 for duplicate, got ${entry2Response.status}`);
    }

    const error = await entry2Response.json();

    if (error.error !== 'Duplicate food entry already exists') {
      throw new Error('Wrong error message: ' + error.error);
    }

    // Verify only one entry exists
    const entriesResponse = await fetch(`${baseUrl}/entries`);
    const entries = await entriesResponse.json();
    const count = entries.filter(e => e.foodId === food.id).length;

    if (count !== 1) {
      throw new Error(`Expected 1 entry, found ${count} entries`);
    }

    console.log('  - Duplicate correctly rejected with 400');
    console.log('  - Only one entry exists in database');
  });

  // Summary
  console.log('\n' + '='.repeat(50));
  console.log(`✅ ALL ${total} TESTS PASSED`);
  console.log(`   Passed: ${passed}/${total}`);
  console.log('='.repeat(50));
}

testNut013().catch(err => {
  console.error('\n❌ Test suite failed:', err);
  console.error('\nStack trace:', err.stack);
  process.exit(1);
});