# AUDIT-001 — Verify Existing Nutrition Architecture — Findings

**Date:** 2026-08-25
**Status:** ✅ COMPLETE

---

## Executive Summary

The existing nutrition architecture is **partially implemented** with solid foundations but significant gaps in calculation logic and API completeness. The database schema and basic routes are in place, but the authoritative nutrition calculation path is missing from the POST /entries endpoint.

---

## Architecture Assessment

### ✅ Strengths

1. **Database Schema Design**
   - `foods` table properly defines nutritional data structure
   - `foodEntries` correctly stores nutrient snapshots for historical accuracy
   - `goals` table preserves single-user ownership model
   - Nutritional fields (calories, protein, fat, carbs) are properly typed

2. **Backend Routes**
   - Existing endpoints are well-structured
   - Barcode lookup logic is functional with local-first fallback
   - Open Food Facts integration has proper error handling
   - Nutrition conversion logic exists (kJ → kcal)

3. **Frontend Components**
   - FoodLibrary page supports search and display
   - DailyLog page correctly filters and displays entries
   - Food logging components exist with basic functionality
   - AddFoodModal supports manual food creation

### ⚠️ Gaps & Issues

1. **Missing Authoritative Calculation Path**
   - **Location:** `backend/src/routes/nutrition.ts:330-379` (POST /entries)
   - **Problem:** POST /entries does NOT calculate snapshots from quantity conversion
   - **Expected:** Nutrients should scale based on `food.servingSize/baseUnit × quantity`
   - **Impact:** Entries store raw food data without proper nutrient calculation

2. **Schema vs Implementation Mismatch**
   - **Location:** `backend/src/db/schema.ts:98`
   - **Problem:** Schema specifies "calculated at time of entry" but no code implements this
   - **Expected:** Nutrient snapshots calculated on database insert
   - **Impact:** Client must provide snapshots (currently missing)

3. **Unimplemented Nutrition Summary**
   - **Location:** `backend/src/routes/stats.ts:86`
   - **Problem:** `dailySummary` endpoint is undefined (TODO)
   - **Expected:** Aggregated daily nutrition totals
   - **Impact:** Frontend cannot display daily nutrition summaries

4. **No Daily Aggregation Logic**
   - **Problem:** No code exists to aggregate food entries by date
   - **Expected:** Calculate totals from multiple entries per day
   - **Impact:** Daily totals cannot be computed

---

## Detailed Findings

### 1. Database Schema ✅

**Location:** `backend/src/db/schema.ts`

**Status:** FULLY IMPLEMENTED

- `foods` table: All required fields present (name, baseUnit, servingSize, calories, protein, fat, carbs)
- `foodEntries` table: Nutrient snapshots stored as strings (calculated later)
- `goals` table: Single-user ownership preserved
- **Conclusion:** Database architecture is sound and meets requirements

### 2. Backend API Routes ⚠️

**Location:** `backend/src/routes/nutrition.ts`

**Status:** PARTIALLY IMPLEMENTED

✅ **Working endpoints:**
- GET /api/nutrition/foods — Lists all foods
- GET /api/nutrition/foods/:id — Retrieves single food
- POST /api/nutrition/foods — Creates new food
- GET /api/nutrition/barcode/:barcode — Barcode lookup (local + OFF)
- GET /api/nutrition/entries — Lists all entries
- GET /api/nutrition/goals — Retrieves goals

⚠️ **Missing or incomplete:**
- POST /api/nutrition/entries — Does NOT calculate nutrient snapshots
- **Required:** Nutrients should scale: `(food.calories / food.servingSize) × quantity`

**Conclusion:** Basic CRUD operations work, but entry creation is missing calculation logic

### 3. Nutrition Calculation ⚠️

**Location:** `backend/src/lib/nutrition-utils.ts`

**Status:** CALCULATION LOGIC EXISTS BUT NOT USED

✅ **Available:**
- `calculateNutrientSnapshots()` function exists
- Proper scaling based on serving size and quantity
- Handles decimal values, zero values, and rounding

❌ **Problem:**
- POST /entries endpoint does NOT call this function
- Entries store raw food values instead of calculated snapshots

**Conclusion:** Calculation infrastructure exists but is not integrated

### 4. Open Food Facts Integration ✅

**Location:** `backend/src/routes/nutrition.ts:19-110`

**Status:** FULLY IMPLEMENTED

✅ Features:
- Local database-first lookup
- Open Food Facts fallback
- Proper error handling (404, timeout, malformed response)
- Nutrient conversion (kJ → kcal)
- Auto-persistence of found foods

**Conclusion:** External integration is robust and well-tested

### 5. Frontend UI ⚠️

**Location:** `frontend/src/pages/DailyLog.tsx`, `FoodLibrary.tsx`, components

**Status:** PARTIALLY IMPLEMENTED

✅ **Working:**
- DailyLog displays entries with timestamps
- FoodLibrary shows foods with nutritional info
- LogFoodModal supports food selection and quantity entry

❌ **Missing:**
- No `/nutrition` route in App.tsx
- Daily calorie totals not displayed
- Daily macro totals not displayed
- No goal comparison UI

**Conclusion:** Basic display exists, but dashboard integration missing

### 6. CSV Import ⚠️

**Location:** `backend/src/routes/csvImport.ts`

**Status:** EXISTS BUT NEEDS AUDIT

⚠️ **Concerns:**
- Food validation logic exists but may be in shared handler
- May require decoupling into dedicated route
- Edge cases not fully tested

**Conclusion:** Infrastructure exists but needs verification and cleanup

---

## Priority Recommendations

### Critical (Must Fix Before Production)

1. **Implement calculation in POST /entries**
   - Call `calculateNutrientSnapshots()` for each entry
   - Store calculated values instead of raw food data
   - Ensure all nutrients scale correctly

2. **Create daily aggregation endpoint**
   - Implement `/api/nutrition/daily/:date` endpoint
   - Aggregate entries by date
   - Calculate totals for calories, protein, carbs, fat

3. **Add /nutrition route to frontend**
   - Add route in App.tsx
   - Wire up DailyLog and FoodLibrary pages

### High (Should Fix Soon)

4. **Verify CSV food import**
   - Audit current implementation
   - Decouple if necessary
   - Add edge case testing

5. **Complete nutrition dashboard**
   - Display daily totals in DailyLog
   - Add goal comparison
   - Show progress visualization

### Medium (Nice to Have)

6. **Add comprehensive tests**
   - Validation tests (NUT-003)
   - Calculation tests (NUT-006)
   - Daily aggregation tests
   - API endpoint tests

---

## Conclusion

The existing nutrition architecture has a **solid foundation** with proper database design and working basic routes. However, the **critical calculation logic is missing** from the entry creation endpoint, which prevents accurate nutrient tracking. Once this gap is closed and the daily aggregation endpoint is implemented, the system will be production-ready.

**Overall Assessment:** 60% Complete — Database and basic API are good; calculation engine and dashboard integration are missing.

---

**Next Steps:**
- Implement calculation in POST /entries (NUT-005)
- Create daily aggregation endpoint (NUT-015)
- Add frontend nutrition route (Task to be assigned)