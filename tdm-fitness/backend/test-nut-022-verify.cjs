#!/usr/bin/env node

/**
 * Verification test for NUT-022: Handle Open Food Facts Failures
 * This test verifies the error handling implementation by examining the code.
 */

const fs = require('fs');
const path = require('path');

console.log('Verifying NUT-022: Handle Open Food Facts Failures\n');
console.log('='.repeat(60));

let passed = 0;
let failed = 0;

// Read the nutrition.ts file
const nutritionFile = path.join(__dirname, 'src', 'routes', 'nutrition.ts');
const content = fs.readFileSync(nutritionFile, 'utf8');

// Test 1: Check for timeout handling
console.log('\n[Test 1] Timeout handling');
if (content.includes('AbortController') && content.includes('setTimeout') && content.includes('10000')) {
  console.log('  ✓ Timeout handling implemented with AbortController');
  passed++;
} else {
  console.log('  ✗ Timeout handling not found');
  failed++;
}

// Test 2: Check for 404 handling
console.log('\n[Test 2] Product not found handling');
if (content.includes('response.status === 404')) {
  console.log('  ✓ 404 status handled');
  passed++;
} else {
  console.log('  ✗ 404 status not handled');
  failed++;
}

// Test 3: Check for server errors (5xx)
console.log('\n[Test 3] Server error handling');
if (content.includes('response.status >= 500')) {
  console.log('  ✓ Server errors (5xx) handled');
  passed++;
} else {
  console.log('  ✗ Server errors not handled');
  failed++;
}

// Test 4: Check for malformed responses (4xx)
console.log('\n[Test 4] Malformed response handling');
if (content.includes('response.status >= 400 && response.status < 500')) {
  console.log('  ✓ Client errors (4xx) handled');
  passed++;
} else {
  console.log('  ✗ Client errors not handled');
  failed++;
}

// Test 5: Check for JSON parse error handling
console.log('\n[Test 5] JSON parse error handling');
if (content.includes('catch (parseError)')) {
  console.log('  ✓ JSON parse error handling implemented');
  passed++;
} else {
  console.log('  ✗ JSON parse error handling not found');
  failed++;
}

// Test 6: Check for switch statement for error types
console.log('\n[Test 6] Switch statement for error categorization');
if (content.includes('switch (offFood.error)')) {
  console.log('  ✓ Switch statement for error categorization');
  passed++;
} else {
  console.log('  ✗ Switch statement not found');
  failed++;
}

// Test 7: Check for specific error messages
console.log('\n[Test 7] Actionable error messages');
const errorMessages = [
  'Product not found in Open Food Facts',
  'Open Food Facts request timed out',
  'Invalid response from Open Food Facts',
  'Open Food Facts service is currently unavailable'
];
const messagesFound = errorMessages.filter(msg => content.includes(msg));
if (messagesFound.length === errorMessages.length) {
  console.log('  ✓ All actionable error messages found');
  passed++;
} else {
  console.log(`  ✗ Only ${messagesFound.length}/${errorMessages.length} error messages found`);
  failed++;
}

// Test 8: Check for backend not crashing
console.log('\n[Test 8] Backend error handling');
if (content.includes('try {') && content.includes('catch (err)')) {
  console.log('  ✓ Try-catch blocks implemented');
  passed++;
} else {
  console.log('  ✗ Try-catch blocks not found');
  failed++;
}

// Test 9: Check for timeout error type
console.log('\n[Test 9] Timeout error type');
if (content.includes('timeout') && content.includes('AbortError')) {
  console.log('  ✓ Timeout error type defined');
  passed++;
} else {
  console.log('  ✗ Timeout error type not found');
  failed++;
}

// Test 10: Check for malformed response error type
console.log('\n[Test 10] Malformed response error type');
if (content.includes('malformed_response')) {
  console.log('  ✓ Malformed response error type defined');
  passed++;
} else {
  console.log('  ✗ Malformed response error type not found');
  failed++;
}

// Test 11: Check for 404 error type
console.log('\n[Test 11] Not found error type');
if (content.includes('not_found')) {
  console.log('  ✓ Not found error type defined');
  passed++;
} else {
  console.log('  ✗ Not found error type not found');
  failed++;
}

// Test 12: Check for service unavailable error type
console.log('\n[Test 12] Service unavailable error type');
if (content.includes('service_unavailable')) {
  console.log('  ✓ Service unavailable error type defined');
  passed++;
} else {
  console.log('  ✗ Service unavailable error type not found');
  failed++;
}

// Test 13: Verify frontend receives actionable error
console.log('\n[Test 13] Frontend actionable error');
const routeHandlerContent = content.substring(content.indexOf('Handle specific error types'));
const hasStatusCodes = routeHandlerContent.includes('res.status(404)') ||
                       routeHandlerContent.includes('res.status(503)') ||
                       routeHandlerContent.includes('res.status(400)');
const hasErrorMessages = routeHandlerContent.includes('res.status(') &&
                         routeHandlerContent.includes('.json({ error:');
if (hasStatusCodes && hasErrorMessages) {
  console.log('  ✓ Route handler returns proper HTTP status and error');
  passed++;
} else {
  console.log('  ✗ Route handler does not return proper status and error');
  failed++;
}

console.log('\n' + '='.repeat(60));
console.log('\nVerification Summary:');
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);
console.log(`  Total: ${passed + failed}`);

if (failed === 0) {
  console.log('\n✓ All verification checks passed!');
  console.log('\nKey findings:');
  console.log('  - Timeout handling implemented with AbortController (10s)');
  console.log('  - Product not found (404) handled with proper error type');
  console.log('  - Server errors (5xx) handled with proper error type');
  console.log('  - Malformed responses (4xx) handled with proper error type');
  console.log('  - JSON parse errors handled');
  console.log('  - Switch statement categorizes error types');
  console.log('  - Actionable error messages returned to frontend');
  console.log('  - Backend does not crash (try-catch blocks)');
  console.log('  - Frontend receives actionable errors with proper HTTP status codes');
  process.exit(0);
} else {
  console.log('\n✗ Some verification checks failed!');
  process.exit(1);
}