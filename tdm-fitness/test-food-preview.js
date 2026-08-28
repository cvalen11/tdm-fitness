const fetch = (await import('node-fetch')).default;

const csv = `name,source,barcode,baseUnit,servingSize,servingDescription,calories,protein,fat,carbs
Apple,custom,123456,ml,100,small apple,52,0.3,0.1,14
Banana,custom,789012,g,100,medium banana,89,1.1,0.3,23
"Invalid - Missing Name",custom,345678,g,100,,52,0.3,0.1,14
Invalid - Negative Calories,custom,901234,g,100,small apple,-52,0.3,0.1,14
Invalid - Invalid Unit,custom,567890,kg,100,small apple,52,0.3,0.1,14
Invalid - Negative Protein,custom,012345,g,100,small apple,52,-0.3,0.1,14
Invalid - Non-numeric,custom,234567,g,100,small apple,not-a-number,0.3,0.1,14
Orange,open_food_facts,111222,ml,100,medium orange,47,0.9,0.1,11`;

async function testPreview() {
  try {
    const response = await fetch('http://localhost:3000/api/import/food/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csv }),
    });

    const result = await response.json();
    console.log('Preview Response:');
    console.log(JSON.stringify(result, null, 2));

    // Verify the results
    console.log('\n--- Verification ---');
    console.log('✓ Total rows:', result.totalRows);
    console.log('✓ Valid rows:', result.validRows);
    console.log('✓ Invalid rows:', result.invalidRows);
    console.log('✓ Duplicate rows:', result.duplicateRows);

    // Check valid rows
    console.log('\n--- Valid Rows ---');
    const validRows = result.results.filter(r => r.valid);
    validRows.forEach(r => {
      console.log(`Row ${r.row}:`, r.data);
    });

    // Check invalid rows
    console.log('\n--- Invalid Rows ---');
    const invalidRows = result.results.filter(r => !r.valid);
    invalidRows.forEach(r => {
      console.log(`Row ${r.row}:`, r.error);
    });

    // Verify counts
    const expectedValid = 4; // Apple, Banana, Orange, and maybe another valid row
    const expectedInvalid = 4; // Missing name, negative calories, invalid unit, negative protein, non-numeric

    console.log('\n--- Expected ---');
    console.log('Valid rows:', expectedValid);
    console.log('Invalid rows:', expectedInvalid);

    if (result.validRows === expectedValid && result.invalidRows === expectedInvalid) {
      console.log('\n✅ Preview test PASSED - Valid and invalid rows correctly represented');
      process.exit(0);
    } else {
      console.log('\n❌ Preview test FAILED - Row counts do not match expected');
      process.exit(1);
    }
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

testPreview();