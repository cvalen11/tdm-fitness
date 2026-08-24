# TDM Fitness — Autonomous Implementation Tasks

Tasks must be completed in dependency order.

A task may only be marked complete after its acceptance criteria and verification requirements pass.

---

## PHASE 0 — AUDIT

### AUDIT-001 — Verify Existing Nutrition Architecture

Inspect and document the actual implementation of:

- foods
- foodEntries
- goals
- nutrition routes
- validation
- barcode lookup
- CSV food import
- FoodLibrary
- DailyLog
- LogFoodModal
- AddFoodModal

Acceptance:
- Existing functionality is accurately documented.
- No unnecessary rewrites are planned.

---

### AUDIT-002 — Identify Existing Nutrition Tests

Find all existing tests covering nutrition functionality.

Acceptance:
- Existing tests are documented.
- Missing coverage is identified.

---

# PHASE 1 — VALIDATION

### NUT-001 — Audit Food Validation

Review existing food validation.

Acceptance:
- Serving size cannot be negative or invalid.
- Base unit accepts only supported units.
- Nutritional values cannot be negative where inappropriate.
- Zero nutritional values remain valid.
- Invalid numeric input is rejected.

---

### NUT-002 — Audit Food Entry Validation

Verify validation of:

- food ID
- quantity
- date/timestamp
- meal type
- notes

Acceptance:
- Invalid entries are rejected.
- Valid entries pass.

---

### NUT-003 — Add Nutrition Validation Tests

Create automated tests covering valid, invalid, zero, negative, decimal, and missing values.

Acceptance:
- All tests pass.

---

# PHASE 2 — CALCULATIONS

### NUT-004 — Audit Existing Nutrition Calculation

Locate the existing calculation logic.

Determine whether multiple implementations exist.

Acceptance:
- A single authoritative calculation path is identified or created.

---

### NUT-005 — Implement/Correct Nutrition Calculation Service

Implement the authoritative calculation logic.

Acceptance:
- 100 kcal/100g × 200g = 200 kcal.
- Macros scale identically.
- Decimal quantities work correctly.
- Rounding is deterministic.

---

### NUT-006 — Add Nutrition Calculation Tests

Test:

- normal quantities
- fractional quantities
- zero nutrients
- decimal nutrition values
- large quantities
- rounding

Acceptance:
- All tests pass.

---

# PHASE 3 — FOOD API

### NUT-007 — Audit Existing Food Endpoints

Verify existing food routes.

Acceptance:
- Existing functionality is documented.
- Missing functionality is identified.

---

### NUT-008 — Complete Food Retrieval/Search

Ensure food retrieval supports the requirements of the existing frontend.

Acceptance:
- Foods can be retrieved.
- Search behaves correctly.
- Invalid requests produce appropriate errors.

---

### NUT-009 — Complete Individual Food Retrieval

Acceptance:
- Individual foods can be retrieved.
- Unknown IDs return appropriate not-found responses.

---

# PHASE 4 — FOOD ENTRY API

### NUT-010 — Audit Food Entry API

Verify existing create/read/update/delete behavior.

---

### NUT-011 — Correct Food Entry Creation

Ensure creating an entry:

- validates input
- verifies food existence
- calculates nutrients
- stores historical nutrient snapshots
- records timestamp

---

### NUT-012 — Prevent Duplicate Submission

Determine appropriate server/client protection against rapid duplicate submissions.

Acceptance:
- A single user action cannot unintentionally create duplicate entries.

---

### NUT-013 — Add Food Entry API Tests

Test valid creation, invalid food IDs, invalid quantities, and calculation correctness.

---

# PHASE 5 — NUTRITION SUMMARY

### NUT-014 — Define Daily Nutrition Aggregation

Document exact aggregation behavior.

---

### NUT-015 — Implement Daily Nutrition Aggregation

Calculate daily:

- calories
- protein
- carbohydrates
- fat

---

### NUT-016 — Integrate Nutrition Goals

Compare daily totals against existing goals.

Return:

- consumed
- goal
- remaining

---

### NUT-017 — Create/Complete Nutrition Statistics Endpoint

Expose nutrition summary through the backend API.

---

### NUT-018 — Test Nutrition Statistics

Verify totals and remaining values against known seeded data.

---

# PHASE 6 — BARCODE

### NUT-019 — Audit Existing Barcode Flow

Verify local lookup and Open Food Facts fallback.

---

### NUT-020 — Validate Barcode Input

Reject invalid barcode requests safely.

---

### NUT-021 — Harden Open Food Facts Response Parsing

Validate external responses before using them.

Handle missing/invalid fields without treating missing values as zero.

---

### NUT-022 — Handle Open Food Facts Failures

Handle:

- timeout
- 500
- malformed response
- unavailable product

without crashing the application.

---

### NUT-023 — Verify Local Persistence of External Foods

Determine and implement the correct behavior for saving usable Open Food Facts results into the existing food library.

Do not introduce a separate cache unless required by the existing architecture.

---

### NUT-024 — Add Barcode Tests

Test local hit, OFF hit, OFF miss, malformed response, and API failure.

---

# PHASE 7 — CSV

### NUT-025 — Audit Existing Food CSV Import

Verify existing implementation.

---

### NUT-026 — Harden Food CSV Validation

Handle:

- missing values
- invalid units
- invalid numbers
- negative values
- duplicate barcodes
- duplicate foods
- malformed rows

---

### NUT-027 — Test Food CSV Preview

Acceptance:
- Invalid rows are clearly reported.
- Valid rows are correctly represented.

---

### NUT-028 — Test Food CSV Commit

Acceptance:
- Valid data imports correctly.
- Invalid data does not corrupt existing data.

---

# PHASE 8 — FOOD LIBRARY UI

### NUT-029 — Audit Food Library

Document existing behavior and missing functionality.

---

### NUT-030 — Add Food Loading/Error/Empty States

---

### NUT-031 — Add Food Detail View

Display:

- food information
- nutritional information
- serving information
- add-to-log action

---

### NUT-032 — Verify Food Library Mobile Layout

---

# PHASE 9 — DAILY LOG UI

### NUT-033 — Add Daily Nutrition Summary

Display daily calories and macros.

---

### NUT-034 — Add Goal/Remaining Display

Display:

- consumed
- goal
- remaining

---

### NUT-035 — Improve Food Logging UX

Improve search, selection, validation, and feedback.

---

### NUT-036 — Add Loading/Error/Empty States

---

### NUT-037 — Verify Duplicate Submission Protection

---

### NUT-038 — Verify Mobile Logging UX

---

# PHASE 10 — DASHBOARD

### NUT-039 — Integrate Nutrition API

Connect dashboard to nutrition summary endpoint.

---

### NUT-040 — Add Calorie Progress

---

### NUT-041 — Add Protein Progress

---

### NUT-042 — Add Carbohydrate Progress

---

### NUT-043 — Add Fat Progress

---

### NUT-044 — Handle Over-Goal Values

Progress display must remain understandable when consumption exceeds the goal.

---

### NUT-045 — Add Dashboard Loading/Error/Empty States

---

# PHASE 11 — INTEGRATION

### NUT-046 — Verify Food Creation → Library

---

### NUT-047 — Verify Food Search → Logging

---

### NUT-048 — Verify Logging → Daily Totals

---

### NUT-049 — Verify Daily Totals → Goals

---

### NUT-050 — Verify Barcode → Food → Logging

---

### NUT-051 — Verify CSV → Food Library → Logging

---

# PHASE 12 — FINAL VERIFICATION

### NUT-052 — Run Backend Typecheck

Must pass.

---

### NUT-053 — Run Frontend Typecheck

Must pass.

---

### NUT-054 — Run Lint

Must pass.

---

### NUT-055 — Run Automated Tests

All tests must pass.

---

### NUT-056 — Run Production Build

Frontend and backend must build successfully.

---

### NUT-057 — Verify Database Migrations

Migrations must apply successfully to a clean database.

---

### NUT-058 — Verify Docker Startup

The complete development environment must start successfully.

---

### NUT-059 — Perform Final Requirements Audit

Compare the completed implementation against:

- PROJECT_STATE.md
- ROADMAP.md
- TASKS.md
- CLAUDE.md
- existing project requirements

Identify any remaining incomplete functionality.

---

### NUT-060 — Final Regression Audit

Verify that nutrition changes did not break:

- workouts
- exercises
- weight tracking
- statistics
- CSV import

---

### NUT-061 — Final Completion Decision

The project may only output:

`PROJECT_COMPLETE`

when every required task is complete and all final verification requirements pass.