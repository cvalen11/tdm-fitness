# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Core Architecture
- **Frontend**: A React application built with TypeScript, Vite, and Tailwind CSS. Located in the `frontend/` directory.
- **Backend**: A Node.js/TypeScript API built with Express. Located in the `backend/` directory.
- **Database**: PostgreSQL managed via Drizzle ORM.
- **Infrastructure**: Docker Compose is used to orchestrate the database and the backend application.
- **Communication**: The backend serves the frontend's built assets from `backend/public` (typically populated from `frontend/dist` during build/deploy).

## Development Commands

### Backend (in `backend/` directory)
- `npm run dev`: Run the backend with just the standard dev script.
- `npm run build`: Compile TypeScript into the `dist` directory.
- `npm run start`: Start the compiled backend.
- `npm run db:generate`: Generate Drizzle migrations based on `schema.ts`.
- `npm run db:migrate`: Run pending database migrations.
- `npm run db:seed`: Seed the database with initial data.

### Frontend (in `frontend/` directory)
- `npm run dev`: Start the Vite development server.
- `npm run build`: Build the production-ready assets.
- `npm run preview`: Preview the production build locally.

### Full Stack
- `docker-compose up`: Start the entire stack (PostgreSQL and backend) using Docker.

## Project Structure

### Backend (`backend/`)
- `src/db/`: Contains database configuration, schema definitions (`schema.ts`), migration scripts, and seeding logic.
- `src/routes/`: Contains the primary API routes and controllers for features like `exercises`, `workouts`, `weight`, `stats`, and `csvImport`.
- `src/index.ts`: Entry point for the Express server.

### Frontend (`frontend/`)
- `src/components/`: Reusable UI components.
- `src/pages/`: Main view components/pages.
- `src/lib/`: Shared utility functions and external library wrappers.
- `src/main.tsx`: Root entry point for the React application.

## Remaining Work: Nutrition System

- **Backend**:
  - Add routes for food management and nutrition tracking.
  - Implement barcode lookup logic (prioritizing local DB, then Open Food Facts).
  - Implement Zod validation for all nutrition-related inputs.
  - Extend CSV import to include food items.
- **Frontend**:
  - Create UI for the food library.
  - Create a scanner for barcode lookups.
  - Build the nutrition dashboard and daily intake logging.
