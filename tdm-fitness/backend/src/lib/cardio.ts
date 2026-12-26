// Cardio activities: which details each one records, and what counts as
// progress. Plain arithmetic on what was logged, like the lifting stats.

export type CardioSession = {
  id: number;
  date: string;
  activity: Activity;
  durationSeconds: number;
  distance: number | null;
  level: number | null;
  floors: number | null;
  speed: number | null;
  incline: number | null;
  rounds: number | null;
  workSeconds: number | null;
  restSeconds: number | null;
  bestSeconds: number | null;
  effort: number | null;
  heartRate: number | null;
  calories: number | null;
  notes: string | null;
};

export type DetailField =
  | "distance"
  | "level"
  | "floors"
  | "speed"
  | "incline"
  | "rounds"
  | "workSeconds"
  | "restSeconds"
  | "bestSeconds";

/** time = shown as m:ss, number = shown as is. */
export type MetricInfo = {
  key: string;
  label: string;
  unit: string;
  format: "time" | "number";
  lowerIsBetter: boolean;
};
export type Point = { id: number; date: string; value: number };
export type MetricSeries = MetricInfo & { points: Point[] };

type Metric = MetricInfo & {
  value: (s: CardioSession) => number | null;
  /** Only sessions with the same value here are comparable. */
  same?: { by: (s: CardioSession) => number | null; label: (v: number) => string };
};

const mph = (s: CardioSession) => (s.distance === null ? null : s.distance / (s.durationSeconds / 3600));

const distance = (unit: string): Metric => ({
  key: "distance",
  label: "Distance",
  unit,
  format: "number",
  lowerIsBetter: false,
  value: (s) => s.distance,
});

const plain = (key: "level" | "floors" | "speed" | "incline" | "rounds", label: string, unit: string): Metric => ({
  key,
  label,
  unit,
  format: "number",
  lowerIsBetter: false,
  value: (s) => s[key],
});

const DURATION: Metric = {
  key: "duration",
  label: "Time",
  unit: "total time",
  format: "time",
  lowerIsBetter: false,
  value: (s) => s.durationSeconds,
};

type ActivityDef = {
  name: string;
  fields: DetailField[];
  /** Best measure of progress first. The first one with data is the headline. */
  metrics: Metric[];
};

export const ACTIVITIES = {
  sprints: {
    name: "Sprints",
    fields: ["rounds", "distance", "workSeconds", "restSeconds", "bestSeconds"],
    metrics: [
      {
        key: "best",
        label: "Best time",
        unit: "sec",
        format: "number",
        lowerIsBetter: true,
        value: (s) => (s.distance === null ? null : s.bestSeconds),
        same: { by: (s) => s.distance, label: (v) => `at ${v} yd` },
      },
      plain("rounds", "Rounds", "rounds"),
      DURATION,
    ],
  },
  jogging: {
    name: "Jogging",
    fields: ["distance"],
    metrics: [
      {
        key: "pace",
        label: "Pace",
        unit: "per mile",
        format: "time",
        lowerIsBetter: true,
        value: (s) => (s.distance === null ? null : s.durationSeconds / s.distance),
      },
      distance("mi"),
      DURATION,
    ],
  },
  stairmaster: {
    name: "Stairmaster",
    fields: ["level", "floors"],
    metrics: [
      {
        key: "rate",
        label: "Floors/min",
        unit: "floors/min",
        format: "number",
        lowerIsBetter: false,
        value: (s) => (s.floors === null ? null : s.floors / (s.durationSeconds / 60)),
      },
      plain("floors", "Floors", "floors"),
      plain("level", "Level", ""),
      DURATION,
    ],
  },
  elliptical: {
    name: "Elliptical",
    fields: ["level", "distance"],
    metrics: [
      {
        key: "pace",
        label: "Speed",
        unit: "mph",
        format: "number",
        lowerIsBetter: false,
        value: mph,
        same: { by: (s) => s.level, label: (v) => `at level ${v}` },
      },
      distance("mi"),
      plain("level", "Resistance", ""),
      DURATION,
    ],
  },
  bike: {
    name: "Bike",
    fields: ["level", "distance"],
    metrics: [
      { key: "pace", label: "Speed", unit: "mph", format: "number", lowerIsBetter: false, value: mph },
      distance("mi"),
      plain("level", "Resistance", ""),
      DURATION,
    ],
  },
  rowing: {
    name: "Rowing",
    fields: ["distance"],
    metrics: [
      {
        key: "pace",
        label: "Split",
        unit: "per 500 m",
        format: "time",
        lowerIsBetter: true,
        value: (s) => (s.distance === null ? null : s.durationSeconds / (s.distance / 500)),
      },
      distance("m"),
      DURATION,
    ],
  },
  incline_walk: {
    name: "Incline walk",
    fields: ["speed", "incline"],
    metrics: [
      {
        // Speed, incline and time in one number.
        key: "climb",
        label: "Feet climbed",
        unit: "ft climbed",
        format: "number",
        lowerIsBetter: false,
        value: (s) =>
          s.speed === null || s.incline === null
            ? null
            : Math.round(s.speed * (s.durationSeconds / 3600) * 5280 * (s.incline / 100)),
      },
      plain("speed", "Speed", "mph"),
      plain("incline", "Incline", "%"),
      DURATION,
    ],
  },
} satisfies Record<string, ActivityDef>;

export type Activity = keyof typeof ACTIVITIES;

export function isActivity(v: unknown): v is Activity {
  return typeof v === "string" && Object.hasOwn(ACTIVITIES, v);
}

/** Of the comparable groups, the one done most often (ties: most recently). */
function commonest(values: (number | null)[]): number | null {
  const counts = new Map<number | null, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let pick: number | null = null;
  let most = 0;
  for (const v of [...values].reverse()) {
    if (counts.get(v)! > most) {
      most = counts.get(v)!;
      pick = v;
    }
  }
  return pick;
}

/**
 * Every metric that has data, best measure of progress first. Never empty
 * for a non-empty list, since the time is always recorded.
 */
export function cardioMetrics(activity: Activity, sessions: CardioSession[]): MetricSeries[] {
  const def: ActivityDef = ACTIVITIES[activity];
  return def.metrics.flatMap(({ value, same, ...info }) => {
    let usable = sessions.filter((s) => value(s) !== null);
    if (usable.length === 0) return [];
    let { unit } = info;
    if (same) {
      const group = commonest(usable.map(same.by));
      usable = usable.filter((s) => same.by(s) === group);
      if (group !== null) unit = `${unit} ${same.label(group)}`;
    }
    const points = usable.map((s) => ({
      id: s.id,
      date: s.date,
      value: Math.round(value(s)! * 100) / 100,
    }));
    return [{ ...info, unit, points }];
  });
}
