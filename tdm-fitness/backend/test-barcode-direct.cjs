#!/usr/bin/env node

/**
 * Direct test of the fetchOpenFoodFacts function
 */

console.log("Testing fetchOpenFoodFacts function directly\n");

const { fetchOpenFoodFacts } = require('./src/routes/nutrition.js');

async function runTests() {
  const testCases = [
    {
      name: 'Valid barcode',
      barcode: '8012500053173',
      expectedType: 'object'
    },
    {
      name: 'Invalid barcode',
      barcode: '9999999999999',
      expectedType: 'object',
      expectedError: 'not_found'
    },
    {
      name: 'Timeout test',
      barcode: '000000001234',
      expectedType: 'object',
      expectedError: 'timeout'
    }
  ];

  let passed = 0;
  let failed = 0;

  for (const testCase of testCases) {
    console.log(`\n[Test] ${testCase.name}`);
    console.log(`  Barcode: ${testCase.barcode}`);

    try {
      const result = await fetchOpenFoodFacts(testCase.barcode);

      if (!result) {
        console.log(`  ✓ Result is null (no data found)`);
        passed++;
      } else if (result && typeof result === 'object' && 'error' in result) {
        const hasError = testCase.expectedError
          ? result.error === testCase.expectedError
          : true;

        if (hasError) {
          console.log(`  ✓ Error found: ${result.error}`);
          passed++;
        } else {
          console.log(`  ✗ Error mismatch`);
          console.log(`  ✗ Expected: ${testCase.expectedError}`);
          console.log(`  ✗ Received: ${result.error}`);
          failed++;
        }
      } else {
        console.log(`  ✓ Valid result found`);
        passed++;
      }
    } catch (err) {
      console.log(`  ✗ Exception: ${err.message}`);
      failed++;
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('\nTest Summary:');
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log(`  Total: ${passed + failed}`);

  if (failed === 0) {
    console.log('\n✓ All tests passed!');
    process.exit(0);
  } else {
    console.log('\n✗ Some tests failed!');
    process.exit(1);
  }
}

runTests();