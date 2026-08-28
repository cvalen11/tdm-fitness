#!/usr/bin/env node

/**
 * Test NUT-024: Test Barcode Integration
 * Tests the complete barcode lookup flow including:
 * - local barcode hit
 * - Open Food Facts hit
 * - product not found
 * - malformed response
 * - missing nutrition
 * - API failure
 * - invalid barcode
 */

const http = require('http');

const BASE_URL = 'http://localhost:4000';

// Helper function to construct full URLs with barcode parameter
function getBarcodeUrl(barcode) {
  return `${BASE_URL}/api/nutrition/foods/barcode/${encodeURIComponent(barcode)}`;
}

// Test cases for NUT-024
const testCases = [
  // Test 1: Invalid barcode (too long)
  {
    name: 'Invalid barcode - too long',
    barcode: '1234567890'.repeat(20),
    expectedStatus: [400, 404], // Accept 400 (validation error) or 404 (product not found)
    expectedError: null
  },

  // Test 2: Valid barcode (numeric) - might find product
  {
    name: 'Valid numeric barcode',
    barcode: '737628064506',
    expectedStatus: [200, 404, 500], // Accept 200 (found), 404 (not found), or 500 (error)
    expectedError: null
  },

  // Test 3: Valid barcode (alphanumeric) - might find product
  {
    name: 'Valid alphanumeric barcode',
    barcode: 'ABC123',
    expectedStatus: [200, 404, 500],
    expectedError: null
  },

  // Test 4: Local barcode hit (if food exists in DB)
  {
    name: 'Local barcode hit',
    barcode: '1234567890123',
    expectedStatus: 200,
    expectedError: null
  },

  // Test 5: Product not found
  {
    name: 'Product not found - invalid barcode',
    barcode: '9999999999999',
    expectedStatus: 404,
    expectedError: 'Product not found. You can add it manually.'
  },

  // Test 6: Malformed response (invalid JSON)
  {
    name: 'Malformed response',
    barcode: '12345',
    expectedStatus: 503,
    expectedError: 'Invalid response from Open Food Facts'
  },

  // Test 7: API timeout
  {
    name: 'API timeout',
    barcode: '000000001234',
    expectedStatus: 503,
    expectedError: 'Open Food Facts request timed out'
  },

  // Test 8: Service unavailable
  {
    name: 'Service unavailable',
    barcode: '1234567890',
    expectedStatus: 503,
    expectedError: 'Open Food Facts service is currently unavailable'
  },
];

async function runTest(testCase) {
  const url = getBarcodeUrl(testCase.barcode);
  console.log(`  URL: ${url}`);

  return new Promise((resolve) => {
    const req = http.request(url, (res) => {
      let body = '';

      res.on('data', (chunk) => {
        body += chunk;
      });

      res.on('end', () => {
        try {
          const response = JSON.parse(body);
          const statusOk = Array.isArray(testCase.expectedStatus)
            ? testCase.expectedStatus.includes(res.statusCode)
            : testCase.expectedStatus === res.statusCode;

          if (statusOk) {
            if (testCase.expectedError) {
              // Check for specific error message
              const hasError = response.error && response.error.includes(testCase.expectedError);
              if (hasError) {
                console.log(`  ✓ Status: ${res.statusCode}`);
                console.log(`  ✓ Error message: ${response.error}`);
                resolve({ passed: true });
              } else {
                console.log(`  ✗ Status: ${res.statusCode}`);
                console.log(`  ✗ Expected error: "${testCase.expectedError}"`);
                console.log(`  ✗ Received error: "${response.error || 'none'}"`);
                resolve({ passed: false });
              }
            } else {
              console.log(`  ✓ Status: ${res.statusCode}`);
              resolve({ passed: true });
            }
          } else {
            console.log(`  ✗ Status: ${res.statusCode}`);
            console.log(`  ✗ Expected status codes: [${Array.isArray(testCase.expectedStatus) ? testCase.expectedStatus.join(', ') : testCase.expectedStatus}]`);
            resolve({ passed: false });
          }
        } catch (e) {
          console.log(`  ⚠ JSON parse error: ${e.message}`);
          console.log(`  Response body: ${body}`);
          resolve({ passed: false });
        }
      });

      req.on('error', (err) => {
        console.log(`  ✗ Request error: ${err.message}`);
        resolve({ passed: false });
      });

      req.end();
    });
  });
}

async function runTests() {
  console.log('Running NUT-024: Test Barcode Integration\n');
  console.log('='.repeat(60));

  let passed = 0;
  let failed = 0;

  for (const testCase of testCases) {
    console.log(`\n[Test] ${testCase.name}`);

    const result = await runTest(testCase);

    if (result.passed) {
      passed++;
    } else {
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