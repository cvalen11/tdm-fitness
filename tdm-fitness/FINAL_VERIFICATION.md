# TDM Fitness — Final Verification

The project is complete only when all applicable requirements below have been verified.

---

# 1. Build & Infrastructure

- [ ] Backend TypeScript compilation passes.
- [ ] Frontend TypeScript compilation passes.
- [ ] Linting passes.
- [ ] Automated tests pass.
- [ ] Production build passes.
- [ ] Database migrations successfully apply to a clean database.
- [ ] Docker environment starts successfully.

---

# 2. Food Data

- [ ] Foods can be created successfully.
- [ ] Valid zero nutritional values are accepted.
- [ ] Negative/invalid nutritional values are rejected where appropriate.
- [ ] Invalid serving sizes are rejected.
- [ ] Supported base units are enforced.
- [ ] Food search works.
- [ ] Individual food retrieval works.

---

# 3. Nutrition Calculations

Verify:

- [ ] 100 kcal/100g × 200g = 200 kcal.
- [ ] Protein scales correctly.
- [ ] Carbohydrates scale correctly.
- [ ] Fat scales correctly.
- [ ] Other supported nutrients scale correctly.
- [ ] Decimal quantities work.
- [ ] Rounding is deterministic.
- [ ] Historical food-entry snapshots remain unchanged when the source food is edited.

---

# 4. Food Logging

- [ ] A valid food can be logged.
- [ ] Invalid food IDs are rejected.
- [ ] Invalid quantities are rejected.
- [ ] Timestamp is recorded.
- [ ] Nutrient snapshots are stored correctly.
- [ ] Daily entries can be retrieved.
- [ ] Entries can be removed/modified where supported.
- [ ] Rapid duplicate submission is prevented.

---

# 5. Nutrition Summary

Verify that daily aggregation correctly returns:

- [ ] Calories consumed.
- [ ] Protein consumed.
- [ ] Carbohydrates consumed.
- [ ] Fat consumed.
- [ ] Calorie goal.
- [ ] Protein goal.
- [ ] Carbohydrate goal.
- [ ] Fat goal.
- [ ] Remaining values.

Also verify:

- [ ] No entries produces zero consumed values.
- [ ] Values above goals are handled correctly.
- [ ] Missing goals are handled safely.

---

# 6. Barcode

- [ ] Valid barcode is accepted.
- [ ] Invalid barcode is rejected.
- [ ] Existing local food is returned without unnecessary external lookup.
- [ ] Unknown local barcode falls back to Open Food Facts.
- [ ] Valid OFF product is normalized correctly.
- [ ] Missing nutrition fields do not silently become zero.
- [ ] Product-not-found behavior is correct.
- [ ] OFF API failure produces a user-safe error.
- [ ] Malformed OFF responses do not crash the application.
- [ ] Duplicate barcode behavior is correct.
- [ ] Usable external foods are persisted according to the application's intended behavior.

---

# 7. CSV Import

- [ ] Valid food rows import successfully.
- [ ] Invalid rows are identified.
- [ ] Invalid units are rejected.
- [ ] Invalid numeric values are rejected.
- [ ] Negative values are rejected where appropriate.
- [ ] Duplicate handling works correctly.
- [ ] Preview works.
- [ ] Commit works.
- [ ] Failed imports do not corrupt existing data.

---

# 8. Food Library UI

- [ ] Food search works.
- [ ] Foods display nutritional information.
- [ ] Food details can be viewed.
- [ ] Food can be added to the daily log.
- [ ] Loading state works.
- [ ] Empty state works.
- [ ] Error state works.
- [ ] Mobile layout works.

---

# 9. Daily Log UI

- [ ] Today's entries display correctly.
- [ ] Quantities display correctly.
- [ ] Timestamps display correctly.
- [ ] Daily calorie total is visible.
- [ ] Daily macros are visible.
- [ ] Goals are visible where configured.
- [ ] Remaining values are correct.
- [ ] Loading state works.
- [ ] Empty state works.
- [ ] Error state works.
- [ ] Mobile layout works.

---

# 10. Dashboard

- [ ] Nutrition data loads.
- [ ] Calories display correctly.
- [ ] Protein displays correctly.
- [ ] Carbohydrates display correctly.
- [ ] Fat displays correctly.
- [ ] Progress indicators reflect actual values.
- [ ] Over-goal values are handled correctly.
- [ ] Loading state works.
- [ ] Error state works.

---

# 11. End-to-End Flow

The following complete scenario must succeed:

1. [ ] Create or import a food.
2. [ ] Find the food in the Food Library.
3. [ ] Log the food.
4. [ ] Verify quantity.
5. [ ] Verify calculated nutrients.
6. [ ] Verify historical nutrient snapshot.
7. [ ] Verify daily aggregation.
8. [ ] Verify goal comparison.
9. [ ] Verify dashboard.
10. [ ] Resolve a food through barcode lookup.
11. [ ] Log the barcode-resolved food.
12. [ ] Verify the resulting daily totals.
13. [ ] Verify CSV food import.

---

# 12. Regression

Existing functionality must continue working:

- [ ] Exercise management.
- [ ] Workout logging.
- [ ] Weight tracking.
- [ ] Statistics.
- [ ] Existing CSV imports.
- [ ] Existing authentication/user behavior.
- [ ] Existing database migrations.

---

# Completion Rule

The project is NOT complete merely because the application builds.

The project is complete only when:

- all required functionality is implemented,
- all applicable automated tests pass,
- all critical integration flows pass,
- the production build succeeds,
- the database is valid,
- existing functionality remains intact,
- and the final requirements audit finds no known incomplete critical work.

Only then may the autonomous agent output:

`PROJECT_COMPLETE`