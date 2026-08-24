# TDM Fitness — Current Project State

## Project Overview

TDM Fitness is a full-stack fitness and health tracking application.

### Stack

- Frontend: React + TypeScript + Vite + Tailwind CSS
- Backend: Node.js + Express + TypeScript
- Database: PostgreSQL + Drizzle ORM
- Infrastructure: Docker / Docker Compose

---

# Currently Implemented

## Fitness Tracking

The existing application already supports the foundational fitness functionality:

- Exercise management
- Workout logging
- Body-weight tracking
- Statistics/progress visualization
- CSV import for existing fitness data

This functionality must be preserved while implementing the nutrition system.

---

# Nutrition System — Existing Implementation

The nutrition system is NOT starting from zero.

## Database

The existing database schema already contains:

### `foods`

The food library contains nutritional information and serving/unit information.

Existing concepts include:

- Food name
- Base unit
- Serving size
- Calories
- Protein
- Carbohydrates
- Fat
- Other nutritional fields already defined by the schema

### `foodEntries`

Food entries record foods consumed by the user.

The existing design stores nutrient snapshots on entries so historical nutrition data does not change when the underlying food definition is later edited.

This behavior must be preserved.

### `goals`

The existing goals structure contains nutrition targets including:

- Calories
- Protein
- Fat
- Carbohydrates

The existing ownership/single-user architecture must be preserved unless repository inspection proves that a change is required.

---

# Backend — Existing Functionality

The nutrition backend already contains functionality for:

- Retrieving foods
- Creating food/food-entry data
- Barcode lookup
- Local food lookup
- Open Food Facts fallback
- Open Food Facts error handling
- Nutrition unit/conversion logic

The existing barcode implementation must be improved rather than unnecessarily replaced.

---

# Frontend — Existing Functionality

## Food Library

`frontend/src/pages/FoodLibrary.tsx`

Already supports:

- Food searching
- Name/barcode searching
- Nutritional information display
- Adding foods

## Daily Log

`frontend/src/pages/DailyLog.tsx`

Already supports:

- Displaying food entries
- Quantities
- Timestamps

## Food Logging

`frontend/src/components/LogFoodModal.tsx`

Already supports:

- Food search
- Food selection
- Quantity
- Meal type
- Notes

## Adding Foods

`frontend/src/components/AddFoodModal.tsx`

Already supports:

- Food creation
- Base unit
- Serving size
- Nutritional information
- Macro entry

---

# CSV Import

The existing CSV import system provides the infrastructure for food imports through:

`backend/src/routes/csvImport.ts`

Note: While the logic for food validation and processing exists, it is currently integrated into a shared handler or requires specific structure. This functionality should be audited and, where necessary, decoupled into a dedicated, clean route for food items.

---

# Confirmed Remaining Work

## Backend

1. Audit and strengthen nutrition validation.
2. Verify nutrition calculation correctness.
3. Complete daily nutrition aggregation/statistics.
4. Harden barcode/Open Food Facts behavior.
5. Verify food-entry API behavior.
6. Verify CSV food import edge cases.
7. Add automated backend tests where missing.

## Frontend

1. Add daily nutrition/macronutrient summary.
2. Integrate nutrition statistics into the dashboard.
3. Improve food search/logging UX.
4. Add food detail functionality where useful.
5. Add loading/error/empty states.
6. Improve barcode lookup UX.
7. Verify mobile responsiveness.

## Final Integration

The complete flow must work:

Food Library
→ Search/Create Food
→ Barcode Lookup
→ Select Food
→ Log Food
→ Calculate Nutrients
→ Daily Nutrition Summary
→ Compare Against Goals

---

# Important Constraints

- Do not rebuild functionality that already exists.
- Do not change the database architecture without a demonstrated need.
- Do not introduce new database fields merely to solve hypothetical problems.
- Do not treat missing nutrition data as zero unless that behavior is explicitly justified.
- Zero nutritional values are valid data and must not automatically be rejected.
- Preserve historical nutrient snapshots in `foodEntries`.
- Preserve existing workout, weight, statistics, and CSV functionality.
- All nutrition calculations must be deterministic and tested.