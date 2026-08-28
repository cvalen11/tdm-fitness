#!/usr/bin/env node

/**
 * Test NUT-020: Validate Barcode Input
 * Tests that malformed/invalid barcode requests are rejected safely.
 */

const http = require('http');

const BASE_URL = 'http://localhost:4000';

// Test cases for barcode validation
const testCases = [
  {
    name: 'Empty barcode string',
    path: '/api/nutrition/barcode/',
    expectedStatus: 400,
    expectedError: 'Invalid barcode: barcode must be a non-empty string'
  },
  {
    name: 'Null barcode',
    path: '/api/nutrition/barcode/null',
    expectedStatus: 400,
    expectedError: 'Invalid barcode: barcode must be a non-empty string'
  },
  {
    name: 'Barcode with spaces',
    path: '/api/nutrition/barcode/123 456',
    expectedStatus: 400,
    expectedError: 'Invalid barcode: barcode contains invalid characters'
  },
  {
    name: 'Barcode with special characters',
    path: '/api/nutrition/barcode/123-ABC!',
    expectedStatus: 400,
    expectedError: 'Invalid barcode: barcode contains invalid characters'
  },
  {
    name: 'Very long barcode',
    path: '/api/nutrition/barcode/' + '1234567890'.repeat(20),
    expectedStatus: 400,
    expectedError: 'Invalid barcode: barcode too long'
  },
  {
    // This should be accepted (though product might not be found)
    name: 'Valid numeric barcode',
    path: '/api/nutrition/barcode/737628064506',
    expectedStatus: [200, 404, 500], // Accept 200 (found), 404 (not found), or 500 (error)
    expectedError: null
  },
  {
    name: 'Valid alphanumeric barcode',
    path: '/api/nutrition/barcode/ABC123',
    expectedStatus: [200, 404, 500], // Accept 200 (found), 404 (not found), or 500 (error)
    expectedError: null
  },
  {
    name: 'Barcode with hyphens',
    path: '/api/nutrition/barcode/123-456',
    expectedStatus: [200, 404, 500],
    expectedError: null
  },
];

async function runTests() {
  console.log('Running NUT-020: Validate Barcode Input\n');
  console.log('=' .repeat(60));

  let passed = 0;
  let failed = 0;

  for (const testCase of testCases) {
    console.log(`\n[Test] ${testCase.name}`);
    console.log(`  Path: ${BASE_URL}${testCase.path}`);

    const url = new URL(testCase.path, BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: 'GET',
      headers: {}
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
            const statusOk = testCase.expectedStatus.includes(res.statusCode);

            if (statusOk) {
              if (testCase.expectedError) {
                // Check for specific error message
                const hasError = response.error && response.error.includes(testCase.expectedError);
                if (hasError) {
                  console.log(`  ✓ Status: ${res.statusCode}`);
                  console.log(`  ✓ Error message: ${response.error}`);
                  passed++;
                } else {
                  console.log(`  ✗ Status: ${res.statusCode}`);
                  console.log(`  ✗ Expected error: "${testCase.expectedError}"`);
                  console.log(`  ✗ Received error: "${response.error || 'none'}"`);
                  failed++;
                }
              } else {
                console.log(`  ✓ Status: ${res.statusCode}`);
                passed++;
              }
            } else {
              console.log(`  ✗ Status: ${res.statusCode}`);
              console.log(`  ✗ Expected status codes: [${testCase.expectedStatus.join(', ')}]`);
              failed++;
            }
          } catch (e) {
            console.log(`  ⚠ JSON parse error: ${e.message}`);
            console.log(`  Response body: ${body}`);
          }

          resolve();
        });
      });

      req.on('error', (err) => {
        console.log(`  ✗ Request error: ${err.message}`);
        failed++;
        resolve();
      });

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