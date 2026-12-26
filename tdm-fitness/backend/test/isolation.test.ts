// Checks that people can't see or change each other's data, by trying every
// route as the wrong person. A route that isn't tried here fails the last test,
// so new ones have to be added.
//
// Needs an empty scratch database (it writes to it), e.g.
//   docker run --rm -d --name tdm-test-db -p 55439:5432 -e POSTGRES_PASSWORD=test -e POSTGRES_DB=tdm_test postgres:16-alpine
//   DATABASE_URL=postgres://postgres:test@localhost:55439/tdm_test npm run db:migrate
//   TEST_DATABASE_URL=postgres://postgres:test@localhost:55439/tdm_test npm test
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Router } from "express";

const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.includes("test")) {
  throw new Error('Set TEST_DATABASE_URL to a scratch database with "test" in its name.');
}
process.env.DATABASE_URL = url;
process.env.PORT = "4999";
process.env.PHOTOS_PER_DAY = "2";
process.env.GEMINI_API_KEY = "fake";
const BASE = "http://localhost:4999";

// Only this server may be reached: Open Food Facts and Gemini are faked.
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const target = String(input);
  if (target.startsWith(BASE)) return realFetch(input, init);
  if (target.includes("generativelanguage")) {
    const text = JSON.stringify({ items: [], notes: "" });
    return Response.json({ status: "completed", steps: [{ type: "model_output", content: [{ type: "text", text }] }] });
  }
  return new Response("{}", { status: 404 });
};

await import("../src/index.js");
const routers: Record<string, Router> = {
  "/api/users": (await import("../src/routes/users.js")).usersRouter,
  "/api/exercises": (await import("../src/routes/exercises.js")).exercisesRouter,
  "/api/workouts": (await import("../src/routes/workouts.js")).workoutsRouter,
  "/api/cardio": (await import("../src/routes/cardio.js")).cardioRouter,
  "/api/weight": (await import("../src/routes/weight.js")).weightRouter,
  "/api/stats": (await import("../src/routes/stats.js")).statsRouter,
  "/api/import": (await import("../src/routes/csvImport.js")).csvImportRouter,
  "/api/nutrition": (await import("../src/routes/nutrition.js")).nutritionRouter,
  "/api/settings": (await import("../src/routes/settings.js")).settingsRouter,
  "/api/peptides": (await import("../src/routes/peptides.js")).peptidesRouter,
};
type Layer = { regexp: RegExp; route?: { path: string; methods: Record<string, boolean> } };
const routes = Object.entries(routers).flatMap(([prefix, router]) =>
  (router.stack as unknown as Layer[]).flatMap(({ regexp, route }) =>
    route
      ? Object.keys(route.methods).map((m) => ({ prefix, regexp, path: route.path, method: m.toUpperCase(), tried: false }))
      : []
  )
);

type Reply = { status: number; body: any };

/** A browser: keeps its login cookie. */
class Person {
  cookie = "";
  async call(method: string, path: string, body?: unknown): Promise<Reply> {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Cookie: this.cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }
  /** Like call, but fails the test unless it worked. */
  async ok(method: string, path: string, body?: unknown) {
    const reply = await this.call(method, path, body);
    assert.ok(reply.status < 300, `${method} ${path} gave ${reply.status} ${JSON.stringify(reply.body)}`);
    return reply.body;
  }
}

function markTried(method: string, path: string) {
  const pathname = path.split("?")[0];
  const route = routes.find(
    (r) =>
      r.method === method &&
      (pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)) &&
      r.regexp.test(pathname.slice(r.prefix.length) || "/")
  );
  assert.ok(route, `no route for ${method} ${path}`);
  route.tried = true;
}

const owner = new Person();
const other = new Person();
const DAY = "2026-03-02";
const PASSWORD = "correct horse";
const BARCODE = "012345678905";

const READS = [
  "/api/exercises?includeInactive=true",
  "/api/workouts",
  "/api/cardio",
  "/api/weight",
  "/api/settings",
  "/api/nutrition/foods",
  "/api/nutrition/foods/recent",
  `/api/nutrition/barcode/${BARCODE}`,
  "/api/nutrition/search?q=oats",
  `/api/nutrition/day/${DAY}`,
  "/api/nutrition/meals",
  "/api/nutrition/goals",
  `/api/nutrition/trend?end=${DAY}`,
  `/api/peptides?today=${DAY}`,
  `/api/peptides/calendar?from=2026-02-01&to=2026-04-01&today=${DAY}`,
  `/api/stats/dashboard?today=${DAY}`,
  `/api/stats/progress?today=${DAY}`,
  "/api/stats/year/2026",
  "/api/stats/prs",
  `/api/stats/progressions?today=${DAY}`,
  "/api/stats/cardio/jogging",
];

/** Everything a person can read about themselves. */
async function readAll(person: Person) {
  const seen: Record<string, Reply> = {};
  for (const path of READS) {
    markTried("GET", path);
    seen[path] = await person.call("GET", path);
  }
  return seen;
}

const vial = { components: [{ name: "Pep", mg: 5 }], waterMl: 2, mixedOn: DAY };
const peptide = { name: "Pep", doseMg: 0.25, schedule: "interval", intervalDays: 7, startDate: DAY, vial };
const jog = { date: DAY, activity: "jogging", durationSeconds: 1800, distance: 3 };
const weightCsv = `date,weight,notes\n${DAY},181,`;
const workoutCsv = `date,workout_type,exercise,set_number,weight,reps,notes\n${DAY},Push,Owner Only Press,1,135,8,`;

after(() => setTimeout(() => process.exit(), 100).unref());

test("the owner sets up the site once", async () => {
  assert.equal((await owner.call("GET", "/api/auth/me")).body.needsSetup, true);
  assert.equal((await owner.call("POST", "/api/auth/setup", { username: "boss", password: "short" })).status, 400);
  await owner.ok("POST", "/api/auth/setup", { username: "Boss", password: PASSWORD });
  assert.deepEqual((await owner.call("GET", "/api/auth/me")).body, {
    user: { id: 1, username: "boss", isAdmin: true },
    needsSetup: false,
  });
  const again = await new Person().call("POST", "/api/auth/setup", { username: "thief", password: PASSWORD });
  assert.equal(again.status, 409);
});

test("an invite makes one account", async () => {
  const { token } = await owner.ok("POST", "/api/users/invites");
  assert.deepEqual(await other.ok("POST", "/api/auth/link", { token }), { username: null });
  const taken = await other.call("POST", "/api/auth/link/use", { token, username: "BOSS", password: PASSWORD });
  assert.equal(taken.status, 409);
  await other.ok("POST", "/api/auth/link/use", { token, username: "friend", password: PASSWORD });
  const twice = await new Person().call("POST", "/api/auth/link/use", { token, username: "x2x", password: PASSWORD });
  assert.equal(twice.status, 404);
  assert.equal((await other.ok("GET", "/api/exercises")).length, 18);
});

test("nothing works signed out, and only the owner manages people", async () => {
  for (const { method, prefix, path } of routes) {
    const target = prefix + path.replace(/:\w+/g, "1");
    assert.equal((await new Person().call(method, target)).status, 401, `${method} ${target}`);
    if (prefix !== "/api/users") continue;
    markTried(method, target);
    assert.equal((await other.call(method, target)).status, 403, `${method} ${target}`);
  }
});

test("people can't see or change each other's data", async () => {
  const before = await readAll(other);

  // The owner logs something of every kind.
  const exercise = await owner.ok("POST", "/api/exercises", { name: "Owner Only Press", workoutType: "Push" });
  await owner.ok("PATCH", `/api/exercises/${exercise.id}`, { isDefault: true });
  const workout = await owner.ok("POST", "/api/workouts", {
    date: DAY,
    workoutType: "Push",
    exercises: [{ exerciseId: exercise.id, sets: [{ weight: 200, reps: 5 }] }],
  });
  await owner.ok("POST", "/api/workouts", { date: DAY, workoutType: "Push", useDefaults: true });
  const detail = await owner.ok("GET", `/api/workouts/${workout.id}`);
  const we = detail.workoutExercises[0];
  const cardio = await owner.ok("POST", "/api/cardio", jog);
  const weight = await owner.ok("POST", "/api/weight", { date: DAY, weight: 180 });
  await owner.ok("PUT", "/api/settings", { weeklyGoal: 5, restSeconds: 60, barWeight: 35 });
  const food = await owner.ok("POST", "/api/nutrition/foods", { name: "Oats", calories: 150, barcode: BARCODE });
  const entry = await owner.ok("POST", "/api/nutrition/entries", {
    date: DAY,
    meal: "lunch",
    foodId: food.id,
    amount: 1,
    unit: "serving",
  });
  const meal = await owner.ok("POST", "/api/nutrition/meals", { name: "Usual", date: DAY, meal: "lunch" });
  await owner.ok("PUT", "/api/nutrition/goals", { calories: 2500 });
  const pep = await owner.ok("POST", "/api/peptides", peptide);
  const [{ vials }] = await owner.ok("GET", `/api/peptides?today=${DAY}`);
  const spare = await owner.ok("POST", `/api/peptides/${pep.id}/vials`, { doseMg: 0.25, vial });
  const dose = await owner.ok("POST", "/api/peptides/doses", { vialId: vials[0].id, date: DAY, units: 10 });

  assert.deepEqual(await readAll(other), before, "the owner's data shows up for someone else");
  const ownersData = await readAll(owner);
  const ownersWorkout = await owner.ok("GET", `/api/workouts/${workout.id}`);

  // Now try to reach each of those by id, from the other account.
  const [{ id: othersExercise }] = await other.ok("GET", "/api/exercises");
  const refused: [string, string, unknown?][] = [
    ["GET", `/api/workouts/${workout.id}`],
    ["GET", `/api/workouts/${workout.id}/summary?today=${DAY}`],
    ["POST", `/api/workouts/${workout.id}/finish`],
    ["PATCH", `/api/workouts/${workout.id}`, { notes: "hi" }],
    ["DELETE", `/api/workouts/${workout.id}`],
    ["POST", `/api/workouts/${workout.id}/exercises`, { exerciseId: othersExercise }],
    ["POST", "/api/workouts", { date: DAY, workoutType: "Push", exercises: [{ exerciseId: exercise.id, sets: [] }] }],
    ["PATCH", `/api/workouts/exercises/${we.id}`, { notes: "hi" }],
    ["DELETE", `/api/workouts/exercises/${we.id}`],
    ["POST", `/api/workouts/exercises/${we.id}/sets`, { weight: 1, reps: 1 }],
    ["PATCH", `/api/workouts/sets/${we.sets[0].id}`, { reps: 1 }],
    ["DELETE", `/api/workouts/sets/${we.sets[0].id}`],
    ["PATCH", `/api/exercises/${exercise.id}`, { name: "Mine now" }],
    ["PATCH", `/api/exercises/${exercise.id}`, { isDefault: true }],
    ["DELETE", `/api/exercises/${exercise.id}`],
    ["GET", `/api/stats/exercise/${exercise.id}`],
    ["PUT", `/api/cardio/${cardio.id}`, jog],
    ["DELETE", `/api/cardio/${cardio.id}`],
    ["PATCH", `/api/weight/${weight.id}`, { weight: 1 }],
    ["DELETE", `/api/weight/${weight.id}`],
    ["GET", `/api/nutrition/foods/${food.id}`],
    ["PATCH", `/api/nutrition/foods/${food.id}`, { name: "Mine now" }],
    ["DELETE", `/api/nutrition/foods/${food.id}`],
    ["POST", "/api/nutrition/entries", { date: DAY, meal: "lunch", foodId: food.id, amount: 1, unit: "serving" }],
    ["PATCH", `/api/nutrition/entries/${entry.id}`, { amount: 9 }],
    ["DELETE", `/api/nutrition/entries/${entry.id}`],
    ["POST", "/api/nutrition/entries/copy", { fromDate: DAY, toDate: DAY, meal: "lunch" }],
    ["POST", "/api/nutrition/meals", { name: "Stolen", date: DAY, meal: "lunch" }],
    ["POST", `/api/nutrition/meals/${meal.id}/log`, { date: DAY, meal: "lunch" }],
    ["DELETE", `/api/nutrition/meals/${meal.id}`],
    ["PUT", `/api/peptides/${pep.id}`, peptide],
    ["PATCH", `/api/peptides/${pep.id}`, { isActive: false }],
    ["DELETE", `/api/peptides/${pep.id}`],
    ["POST", `/api/peptides/${pep.id}/vials`, { doseMg: 1, vial }],
    ["DELETE", `/api/peptides/vials/${spare.id}`],
    ["POST", "/api/peptides/doses", { vialId: vials[0].id, date: DAY, units: 1 }],
    ["PUT", `/api/peptides/doses/${dose.id}`, { vialId: vials[0].id, date: DAY, units: 1 }],
    ["DELETE", `/api/peptides/doses/${dose.id}`],
    // Its exercise is only in the owner's library.
    ["POST", "/api/import/workouts/commit", { csv: workoutCsv }],
  ];
  for (const [method, path, body] of refused) {
    markTried(method, path);
    const { status } = await other.call(method, path, body);
    assert.ok(status === 404 || status === 400, `${method} ${path} gave ${status}`);
  }
  const lastTime = `/api/exercises/${exercise.id}/last-performance`;
  markTried("GET", lastTime);
  assert.deepEqual(await other.ok("GET", lastTime), { lastWorkout: null, suggestion: null, allTimeBest: null });

  assert.deepEqual(await readAll(other), before, "a refused request changed something");

  // Using their own account normally, down to the same names and dates.
  const mine = await other.ok("POST", "/api/exercises", { name: "Owner Only Press", workoutType: "Push" });
  const othersPeptide = await other.ok("POST", "/api/peptides", peptide);
  const [{ vials: othersVials }] = await other.ok("GET", `/api/peptides?today=${DAY}`);
  const othersDose = { date: DAY, units: 5 };
  const stolenDose = await other.call("PUT", `/api/peptides/doses/${dose.id}`, { ...othersDose, vialId: othersVials[0].id });
  assert.equal(stolenDose.status, 404, "moved someone's dose into their own vial");
  assert.ok(othersPeptide.id !== pep.id && mine.id !== exercise.id);
  const allowed: [string, string, unknown?][] = [
    ["POST", "/api/exercises", { name: "Another", workoutType: "Legs" }],
    ["POST", "/api/workouts", { date: DAY, workoutType: "Push", useDefaults: true }],
    ["POST", "/api/cardio", jog],
    ["POST", "/api/weight", { date: DAY, weight: 150 }],
    ["PUT", "/api/settings", { weeklyGoal: 2, restSeconds: 90, barWeight: 45 }],
    ["POST", "/api/nutrition/foods", { name: "Oats", calories: 999, barcode: BARCODE }],
    ["POST", "/api/nutrition/entries/quick", { date: DAY, meal: "lunch", calories: 100 }],
    [
      "POST",
      "/api/nutrition/entries/estimated",
      { date: DAY, meal: "lunch", items: [{ name: "Rice", grams: 100, calories: 130, protein: 3, carbs: 28, fat: 0 }] },
    ],
    ["PUT", "/api/nutrition/goals", { calories: 1800 }],
    ["POST", "/api/peptides", peptide],
  ];
  for (const [method, path, body] of allowed) {
    markTried(method, path);
    await other.ok(method, path, body);
  }
  // Imports only look for duplicates in their own data.
  for (const [kind, csv] of [["weight", weightCsv.replace(DAY, "2026-03-03")], ["workouts", workoutCsv]] as const) {
    markTried("POST", `/api/import/${kind}/preview`);
    markTried("POST", `/api/import/${kind}/commit`);
    assert.equal((await other.ok("POST", `/api/import/${kind}/preview`, { csv })).duplicateRows, 0);
    assert.equal((await other.ok("POST", `/api/import/${kind}/commit`, { csv })).skipped, 0);
  }

  assert.deepEqual(await readAll(owner), ownersData, "the owner's data changed");
  assert.deepEqual(await owner.ok("GET", `/api/workouts/${workout.id}`), ownersWorkout);
  const same = await owner.call("POST", "/api/nutrition/foods", { name: "Oats 2", calories: 1, barcode: BARCODE });
  assert.equal(same.status, 409, "one person can't save a barcode twice");
});

test("the photo limit is per person", async () => {
  const photo = { image: "/9j/AAAA" };
  markTried("POST", "/api/nutrition/photo");
  await other.ok("POST", "/api/nutrition/photo", photo);
  await other.ok("POST", "/api/nutrition/photo", photo);
  assert.equal((await other.call("POST", "/api/nutrition/photo", photo)).status, 429);
  await owner.ok("POST", "/api/nutrition/photo", photo);
});

test("passwords, reset links and removal", async () => {
  const phone = new Person();
  await phone.ok("POST", "/api/auth/login", { username: " Friend ", password: PASSWORD });
  const wrong = { currentPassword: "nope", newPassword: "another one" };
  assert.equal((await other.call("POST", "/api/auth/password", wrong)).status, 400);
  await other.ok("POST", "/api/auth/password", { currentPassword: PASSWORD, newPassword: "another one" });
  assert.equal((await phone.call("GET", "/api/weight")).status, 401, "other devices are signed out");
  await other.ok("GET", "/api/weight");

  const { users } = await owner.ok("GET", "/api/users");
  const { id } = users.find((u: { username: string }) => u.username === "friend");
  assert.deepEqual(Object.keys(users[0]).sort(), ["createdAt", "id", "isAdmin", "username"]);
  const { token } = await owner.ok("POST", `/api/users/${id}/reset-link`);
  assert.deepEqual(await phone.ok("POST", "/api/auth/link", { token }), { username: "friend" });
  await phone.ok("POST", "/api/auth/link/use", { token, password: "third password" });
  assert.equal((await phone.ok("GET", "/api/weight")).length, 2, "a reset keeps their data");
  assert.equal((await other.call("GET", "/api/weight")).status, 401);

  await phone.ok("POST", "/api/auth/logout");
  assert.equal((await phone.call("GET", "/api/weight")).status, 401);
  for (let i = 0; i < 10; i++) {
    assert.equal((await phone.call("POST", "/api/auth/login", { username: "friend", password: "guess" })).status, 401);
  }
  const locked = await phone.call("POST", "/api/auth/login", { username: "friend", password: "third password" });
  assert.equal(locked.status, 429);

  assert.equal((await owner.call("DELETE", "/api/users/1")).status, 400);
  const ownersData = await readAll(owner);
  await owner.ok("DELETE", `/api/users/${id}`);
  assert.deepEqual(await readAll(owner), ownersData);
  assert.equal((await owner.ok("GET", "/api/users")).users.length, 1);
});

test("every route was tried", () => {
  assert.deepEqual(
    routes.filter((r) => !r.tried).map((r) => `${r.method} ${r.prefix}${r.path}`),
    []
  );
});
