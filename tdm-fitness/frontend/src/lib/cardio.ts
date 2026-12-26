import type { Activity, CardioDetails, CardioSession } from "./types";
import { formatSeconds } from "./format";

export type DetailField = { key: keyof CardioDetails; label: string; whole?: boolean };

const wholeNumbers = { whole: true };

/** In display order. The fields match the backend's lib/cardio.ts. */
export const ACTIVITIES: { id: Activity; name: string; fields: DetailField[] }[] = [
  {
    id: "sprints",
    name: "Sprints",
    fields: [
      { key: "rounds", label: "Rounds", ...wholeNumbers },
      { key: "distance", label: "Yards per sprint" },
      { key: "bestSeconds", label: "Best time (sec)" },
      { key: "workSeconds", label: "Seconds per sprint", ...wholeNumbers },
      { key: "restSeconds", label: "Rest (sec)", ...wholeNumbers },
    ],
  },
  { id: "jogging", name: "Jogging", fields: [{ key: "distance", label: "Distance (mi)" }] },
  {
    id: "stairmaster",
    name: "Stairmaster",
    fields: [
      { key: "level", label: "Level" },
      { key: "floors", label: "Floors", ...wholeNumbers },
    ],
  },
  {
    id: "elliptical",
    name: "Elliptical",
    fields: [
      { key: "level", label: "Resistance" },
      { key: "distance", label: "Distance (mi)" },
    ],
  },
  {
    id: "bike",
    name: "Bike",
    fields: [
      { key: "level", label: "Resistance" },
      { key: "distance", label: "Distance (mi)" },
    ],
  },
  { id: "rowing", name: "Rowing", fields: [{ key: "distance", label: "Distance (m)" }] },
  {
    id: "incline_walk",
    name: "Incline walk",
    fields: [
      { key: "speed", label: "Speed (mph)" },
      { key: "incline", label: "Incline (%)" },
    ],
  },
];

export const activityOf = (id: Activity) => ACTIVITIES.find((a) => a.id === id)!;

/** Index + 1 is the stored value. */
export const EFFORTS = ["Easy", "Moderate", "Hard", "All out"];

/** "20:00 · level 8 · 85 floors" */
export function describeCardio(s: CardioSession): string {
  const parts = [formatSeconds(s.durationSeconds)];
  if (s.activity === "sprints") {
    const each = s.distance !== null ? `${s.distance} yd` : s.workSeconds !== null ? `${s.workSeconds} sec` : null;
    if (s.rounds !== null) parts.push(each ? `${s.rounds} × ${each}` : `${s.rounds} rounds`);
    else if (each) parts.push(each);
    if (s.bestSeconds !== null) parts.push(`best ${s.bestSeconds} sec`);
    if (s.restSeconds !== null) parts.push(`${s.restSeconds} sec rest`);
  } else {
    if (s.level !== null) parts.push(`level ${s.level}`);
    if (s.speed !== null) parts.push(`${s.speed} mph`);
    if (s.incline !== null) parts.push(`${s.incline}% incline`);
    if (s.distance !== null) parts.push(`${s.distance.toLocaleString()} ${s.activity === "rowing" ? "m" : "mi"}`);
    if (s.floors !== null) parts.push(`${s.floors} floors`);
  }
  return parts.join(" · ");
}
