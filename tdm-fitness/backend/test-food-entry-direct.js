/**
 * Direct test for food entry creation
 */

async function testFoodEntryDirect() {
  const baseUrl = 'http://localhost:4000/api/nutrition';

  // Test 1: Check if the food exists first
  console.log('1. Checking if food with ID 1 exists...');
  const foodResponse = await fetch(`${baseUrl}/foods/1`);
  const food = await foodResponse.json();
  console.log('Food:', food);

  // Test 2: Try to create an entry with an existing food
  console.log('\n2. Creating a food entry with food ID 1...');
  const entryResponse = await fetch(`${baseUrl}/entries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      foodId: 1,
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

  console.log('\n✅ Test passed!');
}

testFoodEntryDirect().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});