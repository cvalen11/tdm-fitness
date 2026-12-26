// Conditions that limit a query to one user, for the tables without a user_id
// of their own: they belong to whoever owns the row they hang from.
import { eq, inArray } from "drizzle-orm";
import { db } from "../db/client.js";
import { peptideDoses, peptides, peptideVials, sets, workoutExercises, workouts } from "../db/schema.js";

export const ownWorkoutExercises = (userId: number) =>
  inArray(
    workoutExercises.workoutId,
    db.select({ id: workouts.id }).from(workouts).where(eq(workouts.userId, userId))
  );

export const ownSets = (userId: number) =>
  inArray(
    sets.workoutExerciseId,
    db.select({ id: workoutExercises.id }).from(workoutExercises).where(ownWorkoutExercises(userId))
  );

export const ownVials = (userId: number) =>
  inArray(
    peptideVials.peptideId,
    db.select({ id: peptides.id }).from(peptides).where(eq(peptides.userId, userId))
  );

export const ownDoses = (userId: number) =>
  inArray(peptideDoses.vialId, db.select({ id: peptideVials.id }).from(peptideVials).where(ownVials(userId)));
