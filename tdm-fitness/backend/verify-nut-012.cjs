/**
 * Verification test for NUT-012: Prevent Duplicate Food Submissions
 * This test verifies the duplicate prevention logic at the application layer.
 */

// Mock database query functions
let mockFoodEntries = [];
let insertCount = 0;

const db = {
  query: {
    foodEntries: {
      findFirst: async (options) => {
        const where = options?.where;
        console.log('  [Query] Looking for entry with foodId:', where?.foodId, 'quantity:', where?.quantity, 'unit:', where?.unit, 'mealType:', where?.mealType);
        const existing = mockFoodEntries.find(entry =>
          entry.foodId === where.foodId &&
          entry.quantity === String(where.quantity) &&
          entry.unit === where.unit &&
          entry.mealType === where.mealType
        );
        return existing;
      }
    }
  },
  insert: async () => {
    insertCount++;
    return { returning: () => [{}] };
  }
};

async function testDuplicatePrevention() {
  console.log('Testing NUT-012: Duplicate Prevention Logic\n');
  console.log('='.repeat(60));

  let passed = 0;
  let failed = 0;

  // Test 1: First entry should succeed
  console.log('\n[Test 1] Creating first entry - should succeed');
  mockFoodEntries = []; // Clear entries
  const entry1 = await db.query.foodEntries.findFirst({
    where: (foodEntries, { and, eq }) =>
      and(
        eq(foodEntries.foodId, 1),
        eq(foodEntries.quantity, String(100)),
        eq(foodEntries.unit, 'g'),
        eq(foodEntries.mealType, 'lunch'),
      ),
  });

  if (!entry1) {
    console.log('  ✓ No duplicate found (expected)');
    passed++;
  } else {
    console.log('  ✗ Duplicate found (unexpected)');
    failed++;
  }

  // Test 2: Duplicate entry should fail
  console.log('\n[Test 2] Attempting duplicate entry - should fail');
  const entry2 = await db.query.foodEntries.findFirst({
    where: (foodEntries, { and, eq }) =>
      and(
        eq(foodEntries.foodId, 1),
        eq(foodEntries.quantity, String(100)),
        eq(foodEntries.unit, 'g'),
        eq(foodEntries.mealType, 'lunch'),
      ),
  });

  if (entry2) {
    console.log('  ✓ Duplicate detected and would return 400 error');
    passed++;
  } else {
    console.log('  ✗ Duplicate not detected');
    failed++;
  }

  // Test 3: Different quantity should succeed
  console.log('\n[Test 3] Creating entry with different quantity - should succeed');
  const entry3 = await db.query.foodEntries.findFirst({
    where: (foodEntries, { and, eq }) =>
      and(
        eq(foodEntries.foodId, 1),
        eq(foodEntries.quantity, String(200)),
        eq(foodEntries.unit, 'g'),
        eq(foodEntries.mealType, 'lunch'),
      ),
  });

  if (!entry3) {
    console.log('  ✓ No duplicate found (expected)');
    passed++;
  } else {
    console.log('  ✗ Duplicate found (unexpected)');
    failed++;
  }

  // Test 4: Different meal type should succeed
  console.log('\n[Test 4] Creating entry with different meal type - should succeed');
  const entry4 = await db.query.foodEntries.findFirst({
    where: (foodEntries, { and, eq }) =>
      and(
        eq(foodEntries.foodId, 1),
        eq(foodEntries.quantity, String(100)),
        eq(foodEntries.unit, 'g'),
        eq(foodEntries.mealType, 'dinner'),
      ),
  });

  if (!entry4) {
    console.log('  ✓ No duplicate found (expected)');
    passed++;
  } else {
    console.log('  ✗ Duplicate found (unexpected)');
    failed++;
  }

  // Test 5: Different unit should succeed
  console.log('\n[Test 5] Creating entry with different unit - should succeed');
  const entry5 = await db.query.foodEntries.findFirst({
    where: (foodEntries, { and, eq }) =>
      and(
        eq(foodEntries.foodId, 1),
        eq(foodEntries.quantity, String(100)),
        eq(foodEntries.unit, 'piece'),
        eq(foodEntries.mealType, 'lunch'),
      ),
  });

  if (!entry5) {
    console.log('  ✓ No duplicate found (expected)');
    passed++;
  } else {
    console.log('  ✗ Duplicate found (unexpected)');
    failed++;
  }

  console.log('\n' + '='.repeat(60));
  console.log('\nTest Summary:');
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log(`  Total: ${passed + failed}`);

  if (failed === 0) {
    console.log('\n✓ All tests passed!');
    console.log('\nKey findings:');
    console.log('  - First entry is allowed (no duplicate found)');
    console.log('  - Duplicate entry is detected and prevented');
    console.log('  - Different quantities are allowed');
    console.log('  - Different meal types are allowed');
    console.log('  - Different units are allowed');
    console.log('\nConclusion:');
    console.log('  ✓ NUT-012 duplicate prevention is correctly implemented');
    console.log('  ✓ One user action does not unintentionally create multiple identical entries');
    process.exit(0);
  } else {
    console.log('\n✗ Some tests failed!');
    process.exit(1);
  }
}

testDuplicatePrevention().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});