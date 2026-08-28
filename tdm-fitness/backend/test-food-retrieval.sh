#!/bin/bash

# Test script for individual food retrieval endpoint

echo "Testing NUT-009: Individual Food Retrieval"
echo "=========================================="
echo ""

# Start the backend server in background
echo "Starting backend server..."
cd backend
npm run dev &
SERVER_PID=$!
sleep 5

# Clean database
echo "Cleaning database..."
node -e "
import { db } from './src/db/client.js';
import { foods } from './src/db/schema.js';
await db.delete(foods);
console.log('Database cleaned');
"

# Create test food
echo "Creating test food..."
node -e "
import { db } from './src/db/client.js';
import { foods } from './src/db/schema.js';
await db.insert(foods).values({
  name: 'Test Food',
  source: 'custom',
  calories: 100,
  protein: 10,
  fat: 5,
  carbs: 20,
  servingSize: 100,
  baseUnit: 'g',
});
console.log('Test food created');
"

sleep 2

# Test 1: Valid ID returns the food
echo ""
echo "Test 1: Valid ID returns the food"
response=$(curl -s -w "\n%{http_code}" "http://localhost:3000/api/nutrition/foods/1")
body=$(echo "$response" | sed -n '1p')
status=$(echo "$response" | sed -n '2p')

if [ "$status" = "200" ] && [ "$body" = '{"name":"Test Food"'"'"',"'"'source'"'"'":"custom"'"'","'"'calories'"'"'":"100"'"'","'"'protein'"'"'":"10"'"'","'"'fat'"'"'":"5"'"'","'"'carbs'"'"'":"20"'"'","'"'baseUnit'"'"'":"g"'"'","'"'servingSize'"'"'":"100"'"'}' ]; then
    echo "✅ PASS: Valid ID returns the food"
else
    echo "❌ FAIL: Valid ID does not return the food"
    echo "Response: $response"
    kill $SERVER_PID 2>/dev/null
    exit 1
fi

# Test 2: Unknown ID returns 404
echo ""
echo "Test 2: Unknown ID returns 404"
response=$(curl -s -w "\n%{http_code}" "http://localhost:3000/api/nutrition/foods/99999")
status=$(echo "$response" | sed -n '2p')

if [ "$status" = "404" ]; then
    echo "✅ PASS: Unknown ID returns 404"
else
    echo "❌ FAIL: Unknown ID does not return 404"
    echo "Response: $response"
    kill $SERVER_PID 2>/dev/null
    exit 1
fi

# Test 3: Invalid ID returns 400
echo ""
echo "Test 3: Invalid ID returns 400"
response=$(curl -s -w "\n%{http_code}" "http://localhost:3000/api/nutrition/foods/abc")
status=$(echo "$response" | sed -n '2p')

if [ "$status" = "400" ]; then
    echo "✅ PASS: Invalid ID returns 400"
else
    echo "❌ FAIL: Invalid ID does not return 400"
    echo "Response: $response"
    kill $SERVER_PID 2>/dev/null
    exit 1
fi

# Test 4: Negative ID returns 400
echo ""
echo "Test 4: Negative ID returns 400"
response=$(curl -s -w "\n%{http_code}" "http://localhost:3000/api/nutrition/foods/-1")
status=$(echo "$response" | sed -n '2p')

if [ "$status" = "400" ]; then
    echo "✅ PASS: Negative ID returns 400"
else
    echo "❌ FAIL: Negative ID does not return 400"
    echo "Response: $response"
    kill $SERVER_PID 2>/dev/null
    exit 1
fi

# Test 5: Zero ID returns 400
echo ""
echo "Test 5: Zero ID returns 400"
response=$(curl -s -w "\n%{http_code}" "http://localhost:3000/api/nutrition/foods/0")
status=$(echo "$response" | sed -n '2p')

if [ "$status" = "400" ]; then
    echo "✅ PASS: Zero ID returns 400"
else
    echo "❌ FAIL: Zero ID does not return 400"
    echo "Response: $response"
    kill $SERVER_PID 2>/dev/null
    exit 1
fi

# Test 6: Non-numeric ID returns 400
echo ""
echo "Test 6: Non-numeric ID returns 400"
response=$(curl -s -w "\n%{http_code}" "http://localhost:3000/api/nutrition/foods/1.5")
status=$(echo "$response" | sed -n '2p')

if [ "$status" = "400" ]; then
    echo "✅ PASS: Non-numeric ID returns 400"
else
    echo "❌ FAIL: Non-numeric ID does not return 400"
    echo "Response: $response"
    kill $SERVER_PID 2>/dev/null
    exit 1
fi

# Cleanup
echo ""
echo "Stopping server..."
kill $SERVER_PID 2>/dev/null

echo ""
echo "=========================================="
echo "All tests passed! ✅"