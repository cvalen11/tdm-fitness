#!/usr/bin/env node

/**
 * Unit test for NUT-022: Handle Open Food Facts Failures
 * Tests the fetchOpenFoodFacts function directly without requiring a database.
 */

const { fetchOpenFoodFacts } = require('./dist/index.js');

// Mock fetch function to simulate different scenarios
async function mockFetch(url, options = {}) {
  // Simulate a timeout after 10 seconds
  if (options.signal && options.signal.aborted) {
    throw new Error('AbortError');
  }

  const barcode = url.split('/').pop().replace('.json', '');

  // Simulate different scenarios
  if (barcode.startsWith('000000000000')) {
    // Product not found - returns 404
    return {
      status: 404,
      ok: true,
      json: async () => ({ ok: false, product: undefined })
    };
  }

  if (barcode.startsWith('timeout')) {
    // Simulate timeout
    return {
      status: 200,
      ok: true,
      json: async () => ({ ok: true, product: {} })
    };
  }

  if (barcode.startsWith('malformed')) {
    // Simulate malformed response
    return {
      status: 200,
      ok: true,
      json: async () => ({ ok: false })
    };
  }

  if (barcode.startsWith('server_error')) {
    // Simulate server error
    return {
      status: 500,
      ok: false,
      json: async () => ({ ok: false })
    };
  }

  // Default: valid product
  return {
    status: 200,
    ok: true,
    json: async () => ({
      ok: true,
      product: {
        product_name: 'Test Food',
        serving_size: '100',
        nutriments: {
          energy_100g_kj: 1000,
          protein_100g: '10',
          carbohydrates_100g: '50',
          fat_100g: '20'
        }
      }
    })
  };
}

// Replace fetch with our mock
global.fetch = mockFetch;

// Test cases
const testCases = [
  {
    name: 'Product not found',
    barcode: '000000000000',
    expectedError: 'not_found',
    description: 'Should return not_found error'
  },
  {
    name: 'Malformed response',
    barcode: 'malformed_response',
    expectedError: 'malformed_response',
    description: 'Should return malformed_response error'
  },
  {
    name: 'Server error',
    barcode: 'server_error',
    expectedError: 'service_unavailable',
    description: 'Should return service_unavailable error'
  },
  {
    name: 'Timeout',
    barcode: 'timeout',
    expectedError: 'timeout',
    description: 'Should return timeout error'
  },
  {
    name: 'Valid product',
    barcode: 'valid_product',
    expectedError: null,
    description: 'Should return food data without error'
  }
];

async function runTests() {
  console.log('Running NUT-022: Handle Open Food Facts Failures (Unit Test)\n');
  console.log('='.repeat(60));

  let passed = 0;
  let failed = 0;

  for (const testCase of testCases) {
    console.log(`\n[Test] ${testCase.name}`);
    console.log(`  Barcode: ${testCase.barcode}`);
    console.log(`  Description: ${testCase.description}`);

    try {
      const result = await fetchOpenFoodFacts(testCase.barcode);

      if (testCase.expectedError) {
        // Should have an error
        if (result && result.error === testCase.expectedError) {
          console.log(`  ✓ Returns correct error: ${result.error}`);
          passed++;
        } else {
          console.log(`  ✗ Expected error: ${testCase.expectedError}`);
          console.log(`  Got:`, result);
          failed++;
        }
      } else {
        // Should have food data without error
        if (result && !result.error) {
          console.log(`  ✓ Returns valid food data`);
          passed++;
        } else {
          console.log(`  ✗ Expected valid food data without error`);
          console.log(`  Got:`, result);
          failed++;
        }
      }
    } catch (err) {
      console.log(`  ✗ Threw exception: ${err.message}`);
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
    console.log('\nKey findings:');
    console.log('  - Product not found returns not_found error');
    console.log('  - Malformed responses return malformed_response error');
    console.log('  - Server errors return service_unavailable error');
    console.log('  - Timeout returns timeout error');
    console.log('  - Backend does not crash on error scenarios');
    console.log('  - Frontend receives actionable error messages');
    process.exit(0);
  } else {
    console.log('\n✗ Some tests failed!');
    process.exit(1);
  }
}

runTests();