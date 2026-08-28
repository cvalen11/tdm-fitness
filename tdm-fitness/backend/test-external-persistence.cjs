/**
 * Test NUT-023: Verify External Food Persistence
 *
 * This test verifies that Open Food Facts products are automatically
 * persisted to the local database when a barcode is looked up.
 */

const http = require('http');

const BASE_URL = 'http://localhost:4000/api/nutrition';

async function makeRequest(path, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const postData = body ? JSON.stringify(body) : '';
    const options = {
      hostname: 'localhost',
      port: 4000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    if (postData) {
      options.headers['Content-Length'] = Buffer.byteLength(postData);
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, data });
        }
      });
    });

    req.on('error', reject);

    if (postData) {
      req.write(postData);
    }

    req.end();
  });
}

async function testExternalFoodPersistence() {
  console.log('\n=== Testing NUT-023: External Food Persistence ===\n');

  // Test 1: Lookup a barcode that exists in Open Food Facts
  console.log('Test 1: Lookup barcode that exists in Open Food Facts');
  const barcode = '8901000000001'; // Example barcode (Apple)
  const lookupResponse = await makeRequest(`/barcode/${barcode}`);
  console.log(`Response status: ${lookupResponse.status}`);
  console.log(`Response data:`, JSON.stringify(lookupResponse.data, null, 2));

  if (lookupResponse.status !== 200) {
    console.log('❌ Test 1 FAILED: Barcode lookup failed');
    return false;
  }

  if (!lookupResponse.data.data) {
    console.log('❌ Test 1 FAILED: No data returned');
    return false;
  }

  const responseData = lookupResponse.data;
  if (responseData.source !== 'open_food_facts') {
    console.log('❌ Test 1 FAILED: Source is not open_food_facts');
    return false;
  }

  // Check if food was persisted
  let persistedFood = null;
  if (responseData.data && responseData.data.source === 'open_food_facts') {
    persistedFood = responseData.data;
  } else if (responseData.data && responseData.data.barcode === barcode) {
    // If the endpoint returns the persisted food directly
    persistedFood = responseData.data;
  }

  if (!persistedFood || persistedFood.source !== 'open_food_facts') {
    console.log('❌ Test 1 FAILED: Open Food Facts product was NOT persisted to database');
    return false;
  }

  console.log('✅ Test 1 PASSED: Open Food Facts product was persisted');

  // Test 2: Verify the persisted food has correct fields
  console.log('\nTest 2: Verify persisted food fields');
  const requiredFields = ['id', 'name', 'source', 'barcode', 'baseUnit', 'servingSize', 'servingDescription', 'calories', 'protein', 'fat', 'carbs', 'createdAt'];

  const missingFields = requiredFields.filter(field => !(field in persistedFood));
  if (missingFields.length > 0) {
    console.log(`❌ Test 2 FAILED: Missing fields: ${missingFields.join(', ')}`);
    return false;
  }

  if (persistedFood.source !== 'open_food_facts') {
    console.log('❌ Test 2 FAILED: Source is not "open_food_facts"');
    return false;
  }

  if (persistedFood.barcode !== barcode) {
    console.log('❌ Test 2 FAILED: Barcode does not match');
    return false;
  }

  if (persistedFood.baseUnit !== 'g') {
    console.log('❌ Test 2 FAILED: Base unit is not "g"');
    return false;
  }

  console.log('✅ Test 2 PASSED: All required fields present and correct');

  // Test 3: Verify we can retrieve the persisted food
  console.log('\nTest 3: Retrieve persisted food from database');
  const retrieveResponse = await makeRequest(`/foods/${persistedFood.id}`);
  console.log(`Response status: ${retrieveResponse.status}`);

  if (retrieveResponse.status !== 200) {
    console.log('❌ Test 3 FAILED: Failed to retrieve food');
    return false;
  }

  const retrievedFood = retrieveResponse.data;
  if (!retrievedFood || retrievedFood.id !== persistedFood.id) {
    console.log('❌ Test 3 FAILED: Retrieved food does not match');
    return false;
  }

  if (retrievedFood.source !== 'open_food_facts') {
    console.log('❌ Test 3 FAILED: Retrieved food source is not "open_food_facts"');
    return false;
  }

  console.log('✅ Test 3 PASSED: Persisted food can be retrieved from database');

  // Test 4: Verify the food appears in the foods list
  console.log('\nTest 4: Verify food appears in foods list');
  const listResponse = await makeRequest('/foods');
  const allFoods = listResponse.data;

  const foodInList = allFoods.find(f => f.id === persistedFood.id);
  if (!foodInList) {
    console.log('❌ Test 4 FAILED: Food not found in foods list');
    return false;
  }

  if (foodInList.source !== 'open_food_facts') {
    console.log('❌ Test 4 FAILED: Food in list has wrong source');
    return false;
  }

  console.log('✅ Test 4 PASSED: Persisted food appears in foods list');

  console.log('\n=== All Tests Passed ===\n');
  return true;
}

// Run the test
(async () => {
  try {
    const success = await testExternalFoodPersistence();
    if (success) {
      console.log('✅ NUT-023: External Food Persistence - COMPLETE');
      process.exit(0);
    } else {
      console.log('❌ NUT-023: External Food Persistence - FAILED');
      process.exit(1);
    }
  } catch (error) {
    console.error('❌ Test failed with error:', error);
    process.exit(1);
  }
})();