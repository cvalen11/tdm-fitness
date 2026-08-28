/**
 * Direct database test for duplicate prevention
 */

import postgres from 'postgres';

async function testDatabase() {
  const connectionString = process.env.DATABASE_URL || 'postgres://tdm:change-me-to-something-real@localhost:5432/tdm_fitness';

  try {
    const pool = postgres(connectionString, { max: 1 });

    // First, create a food
    console.log('1. Creating a new food...');
    const foodResult = await pool`
      INSERT INTO foods (name, source, barcode, base_unit, serving_size, serving_description, calories, protein, fat, carbs)
      VALUES (${'Test Food'}, ${'custom'}, ${'1234567890123'}, ${'g'}, ${100}, ${'100g'}, ${200}, ${20}, ${10}, ${30})
      RETURNING id
    `;

    const foodId = foodResult[0].id;
    console.log('✓ Food created:', foodId);

    // First entry
    console.log('\n2. Creating first food entry...');
    await pool`
      INSERT INTO food_entries (food_id, quantity, unit, meal_type, notes, snapshot_calories, snapshot_protein, snapshot_fat, snapshot_carbs, timestamp)
      VALUES (${foodId}, ${100}, ${'g'}, ${'lunch'}, ${null}, ${200}, ${20}, ${10}, ${30}, NOW())
    `;
    console.log('✓ First entry created');

    // Second attempt - should fail due to unique constraint
    console.log('\n3. Attempting to create duplicate entry...');
    try {
      await pool`
        INSERT INTO food_entries (food_id, quantity, unit, meal_type, notes, snapshot_calories, snapshot_protein, snapshot_fat, snapshot_carbs, timestamp)
        VALUES (${foodId}, ${100}, ${'g'}, ${'lunch'}, ${null}, ${200}, ${20}, ${10}, ${30}, NOW())
      `;
      console.error('✗ FAILED: Duplicate entry was created! This should have been prevented.');
      process.exit(1);
    } catch (err) {
      console.log('✓ Duplicate prevented correctly:', err.message.includes('unique') ? 'Unique constraint violation' : err.message);
    }

    // Verify the first entry still exists
    console.log('\n4. Verifying first entry still exists...');
    const entryResult = await pool`SELECT * FROM food_entries WHERE id = 1`;
    if (entryResult.length === 0) {
      console.error('✗ FAILED: First entry was deleted!');
      process.exit(1);
    }

    console.log('✓ First entry still exists:', entryResult[0].id);

    console.log('\n✅ All tests passed! Duplicate prevention is working correctly.');
    await pool`COMMIT`;
  } catch (err) {
    console.error('Test failed:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

testDatabase();