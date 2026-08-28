/**
 * Debug test for food entry creation
 */

async function testFoodEntry() {
  const baseUrl = 'http://localhost:4000/api/nutrition';

  // First, create a new food
  console.log('1. Creating a new food...');
  const foodResponse = await fetch(`${baseUrl}/foods`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Food for Entry Creation',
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

  // Create a food entry
  console.log('\n2. Creating a food entry...');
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
    console.error('Failed to create entry:', await entryResponse.text());
    console.error('Status:', entryResponse.status);
    const errorData = await entryResponse.json();
    console.error('Error details:', errorData);
    process.exit(1);
  }

  const entry = await entryResponse.json();
  console.log('✓ Entry created:', entry.id);
  console.log('Entry details:', entry);

  console.log('\n✅ All tests passed!');
}

testFoodEntry().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});