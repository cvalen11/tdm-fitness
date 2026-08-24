# TDM Fitness — Nutrition System Roadmap

The objective is to complete and production-harden the existing Nutrition System without unnecessarily rewriting existing functionality.

The implementation must proceed from backend correctness → API reliability → frontend functionality → integration testing → final verification.

---

# Phase 0 — Existing Functionality Audit

Before modifying functionality:

- Verify the existing foods schema.
- Verify food-entry schema and nutrient snapshots.
- Verify goals schema and ownership model.
- Verify existing nutrition routes.
- Verify existing barcode/Open Food Facts implementation.
- Verify existing CSV food import.
- Verify frontend nutrition pages/components.
- Identify missing automated tests.

### Exit Criteria

The implementation plan accurately distinguishes:

- implemented
- partially implemented
- broken
- missing
- requires testing only

No existing functionality is unnecessarily rewritten.

---

# Phase 1 — Nutrition Data Integrity

## Objectives

Ensure nutrition data is represented and validated correctly.

### Work

- Audit existing food fields.
- Audit serving-size semantics.
- Audit base-unit semantics.
- Validate positive quantities and serving sizes.
- Reject negative nutritional values where inappropriate.
- Allow legitimate zero nutritional values.
- Validate numeric input safely.
- Validate food-entry quantities.
- Validate meal types and other existing enumerations.
- Verify database constraints.
- Verify historical nutrient snapshots.

### Important Rule

Do NOT introduce a field such as `refresh_rate` unless the existing architecture has a demonstrated requirement for it.

Do NOT reject foods merely because a nutrient is zero.

---

# Phase 2 — Nutrition Calculation Engine

## Objectives

Create one authoritative calculation path for determining consumed nutrition.

The system must correctly calculate nutrients from:

Food nutritional values
×
quantity consumed
÷
food nutritional basis

For example:

100 kcal / 100g × 200g = 200 kcal

The same calculation model must be applied consistently to:

- Calories
- Protein
- Carbohydrates
- Fat
- Fiber
- Sugar
- Sodium
- Any other nutrients already supported by the database

### Requirements

- Use appropriate numeric/decimal handling.
- Define rounding behavior.
- Avoid duplicated calculation logic across routes/components.
- Store historical calculated values on food entries as currently designed.
- Add automated tests for calculations.

---

# Phase 3 — Nutrition Backend API

## Objectives

Ensure the backend exposes all functionality required by the frontend.

Audit and complete the existing endpoints for:

### Foods

- List foods
- Search foods
- Retrieve individual food
- Create food
- Update food where supported
- Delete food where supported

### Food Entries

- Retrieve entries for a date
- Create an entry
- Update an entry where supported
- Delete an entry
- Correctly calculate/store nutrient snapshots

### Nutrition Summary

Create or complete an endpoint that provides:

- Current calories
- Goal calories
- Remaining calories
- Current protein
- Goal protein
- Remaining protein
- Current carbohydrates
- Goal carbohydrates
- Remaining carbohydrates
- Current fat
- Goal fat
- Remaining fat

The endpoint must use the existing goals architecture.

---

# Phase 4 — Barcode / Open Food Facts

## Objectives

Make barcode lookup reliable without unnecessarily introducing another caching architecture.

### Flow

1. Validate barcode.
2. Search local food database.
3. If found, return local food.
4. If not found, query Open Food Facts.
5. Validate the external response.
6. Normalize usable nutrition data.
7. Determine whether the product contains sufficient information.
8. Persist it locally if that is consistent with the existing application behavior.
9. Return the normalized food.

### Handle

- Invalid barcode
- Local match
- Open Food Facts match
- Product not found
- Open Food Facts timeout
- Open Food Facts server error
- Malformed response
- Missing product name
- Missing serving information
- Missing nutritional values
- Duplicate barcode
- Invalid nutritional values

### Important Rules

Missing data must not automatically become zero.

Zero means zero.

Missing means unavailable.

Do not add a separate caching system unless repository inspection demonstrates that it is actually needed.

---

# Phase 5 — CSV Food Import

## Objectives

Harden the existing food import rather than replacing it.

Verify:

- Valid food imports
- Invalid food imports
- Missing required fields
- Invalid units
- Invalid numeric values
- Negative values
- Zero values
- Duplicate foods
- Duplicate barcodes
- Empty rows
- Malformed rows
- Preview behavior
- Commit behavior
- Transaction/rollback behavior where applicable

Note: Ensure the import logic is clearly accessible and not reliant on shared/complex routes.

Existing workout and weight imports must remain functional.

---

# Phase 6 — Food Library

## Objectives

Complete the existing Food Library.

### Requirements

- Search by name
- Search by barcode where currently supported
- Clear result states
- Loading state
- Error state
- Empty state
- Nutritional information
- Food detail view
- Add-to-log action
- Add/edit functionality where already supported

Do not add unnecessary functionality simply because it could be useful.

---

# Phase 7 — Daily Food Logging

## Objectives

Make daily logging complete and reliable.

### Requirements

- Search foods
- Select food
- Enter quantity
- Select meal type
- Add notes where supported
- Validate quantity
- Calculate nutrition correctly
- Submit entry
- Prevent duplicate submissions from rapid clicks
- Show loading state
- Show successful completion
- Show actionable errors
- Update the daily log after successful submission

---

# Phase 8 — Nutrition Dashboard

## Objectives

Expose daily nutrition progress to the user.

### Dashboard must show

- Calories consumed / goal
- Protein consumed / goal
- Carbohydrates consumed / goal
- Fat consumed / goal
- Remaining values
- Progress visualization

### Additional states

- No food logged
- No goals configured
- Loading
- API failure
- Values exceeding goals

Progress must remain visually meaningful when consumption exceeds the target.

---

# Phase 9 — Mobile / UX / Error Handling

Verify:

- Daily log is usable on mobile.
- Food search is usable on mobile.
- Logging modal does not cause horizontal scrolling.
- Barcode lookup provides feedback while loading.
- Barcode failures provide human-readable errors.
- Empty states tell the user what to do next.
- API errors are not exposed as raw technical errors.
- Forms prevent invalid submissions.

---

# Phase 10 — Automated Testing

Add or complete tests for:

### Database

- Food creation
- Food entries
- Nutrient snapshots
- Constraints
- Duplicate handling

### Calculations

- Normal quantities
- Fractional quantities
- Zero nutrients
- Large quantities
- Decimal quantities
- Rounding

### API

- Valid requests
- Invalid requests
- Missing data
- Authentication/authorization where applicable
- Not-found behavior
- Error handling

### Barcode

- Local match
- External match
- External miss
- API failure
- Malformed response
- Missing nutrition

### CSV

- Valid import
- Invalid rows
- Duplicate rows
- Invalid units
- Invalid numbers
- Preview
- Commit

### Frontend

- Food search
- Food selection
- Logging
- Dashboard calculations/display
- Loading
- Empty
- Error
- Mobile layout where automated testing is practical

---

# Phase 11 — Full Integration Verification

Verify the complete user flow:

1. Create/import a food.
2. Find the food in the library.
3. Log the food.
4. Verify the food entry.
5. Verify nutrient calculations.
6. Verify daily totals.
7. Verify goal comparison.
8. Verify dashboard display.
9. Verify barcode lookup.
10. Verify CSV import.
11. Verify errors and edge cases.

---

# Phase 12 — Final Audit

The project may only be considered complete when:

- All defined requirements are implemented.
- All tasks are complete.
- TypeScript passes.
- Linting passes.
- Tests pass.
- Production build passes.
- Database migrations work.
- Docker environment starts correctly.
- Nutrition calculations are verified.
- Barcode integration is verified.
- CSV food import is verified.
- Existing fitness functionality remains functional.
- Frontend/backend integration is verified.
- No known critical TODOs remain.