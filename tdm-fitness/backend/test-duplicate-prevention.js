/**
 * Test script to verify duplicate prevention
 */

async function testDuplicatePrevention() {
  const baseUrl = 'http://localhost:4000/api/nutrition';

  // First, create a new food
  console.log('1. Creating a new food...');
  const foodResponse = await fetch(`${baseUrl}/foods`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Food for Duplicate Prevention',
      source: 'custom',
      barcode: '1234567890123',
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
    console.error('Failed to create food:', await foodResponse.text());
    process.exit(1);
  }

  const food = await foodResponse.json();
  console.log('✓ Food created:', food.id);

  // First entry
  console.log('\n2. Creating first food entry...');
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
    console.error('Failed to create first entry:', await entry1Response.text());
    process.exit(1);
  }

  const entry1 = await entry1Response.json();
  console.log('✓ First entry created:', entry1.id);

  // Second attempt - should fail due to unique constraint
  console.log('\n3. Attempting to create duplicate entry...');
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
    console.error('✗ FAILED: Duplicate entry was created! This should have been prevented.');
    process.exit(1);
  }

  const entry2Error = await entry2Response.json();
  console.log('✓ Duplicate prevented correctly:', entry2Error.error || entry2Error.message);

  // Verify the first entry still exists
  console.log('\n4. Verifying first entry still exists...');
  const entriesResponse = await fetch(`${baseUrl}/entries`);
  const entries = await entriesResponse.json();
  const firstEntry = entries.find(e => e.id === entry1.id);

  if (!firstEntry) {
    console.error('✗ FAILED: First entry was deleted!');
    process.exit(1);
  }

  console.log('✓ First entry still exists:', firstEntry.id);

  console.log('\n✅ All tests passed! Duplicate prevention is working correctly.');
}

testDuplicatePrevention().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});