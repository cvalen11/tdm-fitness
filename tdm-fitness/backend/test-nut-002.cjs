#!/usr/bin/env node

/**
 * Test NUT-002: Correct Food Entry Validation
 * Tests that the API validates:
 * - food ID
 * - quantity
 * - unit
 * - meal type
 * - notes
 * - timestamp/date where applicable
 */

const http = require('http');

const BASE_URL = 'http://localhost:4001';

// Test cases for food entry validation
const testCases = [
  {
    name: 'Valid food entry with food ID',
    body: {
      foodId: 1,
      quantity: 100,
      unit: 'g',
      mealType: 'breakfast',
      notes: 'Test entry'
    },
    expectedStatus: 200,
    description: 'Valid entry should pass'
  },
  {
    name: 'Zero quantity should be rejected',
    body: {
      foodId: 1,
      quantity: 0,
      unit: 'g',
      mealType: 'breakfast',
    },
    expectedStatus: 400,
    description: 'Zero quantity should be rejected'
  },
  {
    name: 'Negative quantity should be rejected',
    body: {
      foodId: 1,
      quantity: -100,
      unit: 'g',
      mealType: 'breakfast',
    },
    expectedStatus: 400,
    description: 'Negative quantity should be rejected'
  },
  {
    name: 'Invalid food ID (zero) should be rejected',
    body: {
      foodId: 0,
      quantity: 100,
      unit: 'g',
      mealType: 'breakfast',
    },
    expectedStatus: 400,
    description: 'Zero food ID should be rejected'
  },
  {
    name: 'Invalid meal type should be rejected',
    body: {
      foodId: 1,
      quantity: 100,
      unit: 'g',
      mealType: 'invalid_meal',
    },
    expectedStatus: 400,
    description: 'Invalid meal type should be rejected'
  },
  {
    name: 'Missing required field: foodId',
    body: {
      quantity: 100,
      unit: 'g',
      mealType: 'breakfast',
    },
    expectedStatus: 400,
    description: 'Missing foodId should be rejected'
  },
  {
    name: 'Missing required field: quantity',
    body: {
      foodId: 1,
      unit: 'g',
      mealType: 'breakfast',
    },
    expectedStatus: 400,
    description: 'Missing quantity should be rejected'
  },
  {
    name: 'Missing required field: unit',
    body: {
      foodId: 1,
      quantity: 100,
      mealType: 'breakfast',
    },
    expectedStatus: 400,
    description: 'Missing unit should be rejected'
  },
  {
    name: 'Missing required field: mealType',
    body: {
      foodId: 1,
      quantity: 100,
      unit: 'g',
    },
    expectedStatus: 400,
    description: 'Missing mealType should be rejected'
  },
  {
    name: 'Valid entry with decimal quantity',
    body: {
      foodId: 1,
      quantity: 150.5,
      unit: 'g',
      mealType: 'lunch',
    },
    expectedStatus: 200,
    description: 'Decimal quantity should be accepted'
  },
  {
    name: 'Valid entry with optional notes',
    body: {
      foodId: 1,
      quantity: 100,
      unit: 'g',
      mealType: 'dinner',
      notes: 'Dinner entry'
    },
    expectedStatus: 200,
    description: 'Optional notes should be accepted'
  },
  {
    name: 'Valid entry with null notes',
    body: {
      foodId: 1,
      quantity: 100,
      unit: 'g',
      mealType: 'snack',
      notes: null
    },
    expectedStatus: 200,
    description: 'Null notes should be accepted'
  },
  {
    name: 'Valid entry with missing notes (no notes field)',
    body: {
      foodId: 1,
      quantity: 100,
      unit: 'g',
      mealType: 'other'
    },
    expectedStatus: 200,
    description: 'Missing notes field should be accepted'
  }
];

async function runTests() {
  console.log('Running NUT-002: Correct Food Entry Validation\n');
  console.log('='.repeat(60));

  let passed = 0;
  let failed = 0;

  for (const testCase of testCases) {
    console.log(`\n[Test] ${testCase.name}`);
    console.log(`  ${testCase.description}`);

    const url = new URL('/api/nutrition/entries', BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    };

    return new Promise((resolve) => {
      const req = http.request(options, (res) => {
        let body = '';

        res.on('data', (chunk) => {
          body += chunk;
        });

        res.on('end', () => {
          try {
            const response = JSON.parse(body);

            // Check status code
            if (res.statusCode !== testCase.expectedStatus) {
              console.log(`  ✗ Status code mismatch: ${res.statusCode} != ${testCase.expectedStatus}`);
              console.log(`  Response:`, JSON.stringify(response, null, 2));
              failed++;
              resolve();
              return;
            }

            // Check if we expect success (200) or error (400)
            if (testCase.expectedStatus === 200) {
              if (res.statusCode === 200) {
                console.log(`  ✓ Valid entry accepted`);
                passed++;
              } else {
                console.log(`  ✗ Expected 200, got ${res.statusCode}`);
                console.log(`  Response:`, JSON.stringify(response, null, 2));
                failed++;
              }
            } else if (testCase.expectedStatus === 400) {
              if (res.statusCode === 400 && response.error) {
                console.log(`  ✓ Invalid entry rejected: ${response.error}`);
                passed++;
              } else {
                console.log(`  ✗ Expected 400 with error`);
                console.log(`  Response:`, JSON.stringify(response, null, 2));
                failed++;
              }
            }

            resolve();
          } catch (e) {
            console.log(`  ✗ JSON parse error: ${e.message}`);
            console.log(`  Response body: ${body}`);
            failed++;
            resolve();
          }
        });
      });

      req.on('error', (err) => {
        console.log(`  ✗ Request error: ${err.message}`);
        failed++;
        resolve();
      });

      req.write(JSON.stringify(testCase.body));
      req.end();
    });
  }
}

async function allDone() {
  console.log('\n' + '='.repeat(60));
  console.log('\nTest Summary:');
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log(`  Total: ${passed + failed}`);

  if (failed === 0) {
    console.log('\n✓ All tests passed!');
    console.log('\nKey findings:');
    console.log('  - Invalid food IDs are rejected');
    console.log('  - Zero/negative quantities are rejected');
    console.log('  - Invalid meal types are rejected');
    console.log('  - Valid entries pass');
    console.log('  - Decimal quantities are accepted');
    console.log('  - Optional notes are handled correctly');
    process.exit(0);
  } else {
    console.log('\n✗ Some tests failed!');
    process.exit(1);
  }
}

// Wait for all promises to complete
let completed = 0;
testCases.forEach(() => {
  completed++;
});

runTests().then(() => {
  completed--;
  if (completed === 0) {
    allDone();
  }
});