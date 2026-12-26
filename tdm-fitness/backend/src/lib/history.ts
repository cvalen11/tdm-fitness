import { and, asc, eq, isNotNull } from "drizzle-orm";
import { db } from "../db/client.js";
import { exercises, sets, workoutExercises, workouts } from "../db/schema.js";
import { setVolume, type SetInput } from "./analytics.js";

export type WorkoutType = "Push" | "Pull" | "Legs" | "Upper";

/** A workout with at least one performed set, holding only performed sets. */
export type Session = {
  id: number;
  date: string;
  workoutType: WorkoutType;
  volume: number;
  setCount: number;
  repCount: number;
  exercises: { exerciseId: number; name: string; sets: SetInput[] }[];
};

/**
 * Every session of a user, oldest first. The dashboard, streaks, milestones, finish
 * summary and year in review are all computed from this one list in plain
 * JS, which is cheap at this scale (one person's history). Workouts that were started
 * but have nothing logged aren't sessions, so they never count.
 */
export async function loadSessions(userId: number): Promise<Session[]> {
  const rows = await db
    .select({
      id: workouts.id,
      date: workouts.date,
      workoutType: workouts.workoutType,
      exerciseId: exercises.id,
      name: exercises.name,
      weight: sets.weight,
      reps: sets.reps,
    })
    .from(sets)
    .innerJoin(workoutExercises, eq(sets.workoutExerciseId, workoutExercises.id))
    .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
    .innerJoin(exercises, eq(workoutExercises.exerciseId, exercises.id))
    .where(and(eq(workouts.userId, userId), isNotNull(sets.reps)))
    .orderBy(
      asc(workouts.date),
      asc(workouts.id),
      asc(workoutExercises.orderIndex),
      asc(workoutExercises.id),
      asc(sets.setNumber)
    );

  const sessions: Session[] = [];
  for (const r of rows) {
    let session = sessions.at(-1);
    if (!session || session.id !== r.id) {
      session = {
        id: r.id,
        date: r.date,
        workoutType: r.workoutType,
        volume: 0,
        setCount: 0,
        repCount: 0,
        exercises: [],
      };
      sessions.push(session);
    }
    let exercise = session.exercises.find((e) => e.exerciseId === r.exerciseId);
    if (!exercise) {
      exercise = { exerciseId: r.exerciseId, name: r.name, sets: [] };
      session.exercises.push(exercise);
    }
    const set = { weight: Number(r.weight), reps: r.reps! };
    exercise.sets.push(set);
    session.volume += setVolume(set.weight, set.reps);
    session.setCount++;
    session.repCount += set.reps;
  }
  return sessions;
}
