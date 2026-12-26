import type { Peptide, PeptideVial, VialComponent } from "./types";
import { fmt } from "./nutrition";
import { formatShortDate } from "./format";

/** Syringe units in 1 mL, on a standard U-100 insulin syringe. */
export const UNITS_PER_ML = 100;

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// One per peptide on the calendar. Gold is left out: it means a record.
const COLORS = ["#6db3f2", "#5cc08f", "#e07fb5", "#e8875c", "#a995ee", "#56c5c9"];

/** Each peptide's calendar colour, by its place in the full list. */
export function peptideColors(all: Peptide[]): Map<number, string> {
  return new Map(all.map((p, i) => [p.id, COLORS[i % COLORS.length]]));
}

export type MassUnit = "mg" | "mcg";

/** A typed number, or null when it's blank, zero or not a number. */
export function positive(text: string): number | null {
  const n = Number(text);
  return text.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null;
}

export const toMg = (n: number, unit: MassUnit) => (unit === "mcg" ? n / 1000 : n);

/** For filling an input: no float noise, no trailing zeros. */
export const plain = (n: number, digits = 4) => fmt(n, digits);

export function formatMg(mg: number): string {
  return mg < 0.1 ? `${fmt(mg * 1000, 1)} mcg` : `${fmt(mg, 3)} mg`;
}

export function formatUnits(units: number): string {
  const text = fmt(units, 1);
  return `${text} unit${text === "1" ? "" : "s"}`;
}

export const totalMg = (components: VialComponent[]) => components.reduce((sum, c) => sum + c.mg, 0);

export function unitsForMg(mg: number, vial: { totalMg: number; waterMl: number }): number {
  return (mg / vial.totalMg) * vial.waterMl * UNITS_PER_ML;
}

export function mgForUnits(units: number, vial: { totalMg: number; waterMl: number }): number {
  return (units / (vial.waterMl * UNITS_PER_ML)) * vial.totalMg;
}

/** "BPC-157 0.25 mg + TB-500 0.25 mg" */
export function formatParts(parts: VialComponent[]): string {
  return parts.map((p) => `${p.name} ${formatMg(p.mg)}`).join(" + ");
}

/** What each peptide of a vial contributes to a total dose. */
export function splitDose(mg: number, components: VialComponent[]): VialComponent[] {
  const total = totalMg(components);
  return components.map((c) => ({ name: c.name, mg: (mg * c.mg) / total }));
}

/** Whole doses in an amount. The nudge is for 0.3 / 0.1 = 2.9999... */
export const wholeDoses = (amount: number, dose: number) => Math.floor(amount / dose + 1e-6);

/** The vial that was in use on a day: the newest one mixed by then. */
export function vialOn(p: Peptide, date: string): PeptideVial {
  return p.vials.find((v) => v.mixedOn <= date) ?? p.vials[p.vials.length - 1];
}

export function describeSchedule(p: Pick<Peptide, "schedule" | "intervalDays" | "weekdays">): string {
  if (p.schedule === "interval") return p.intervalDays === 1 ? "Every day" : `Every ${p.intervalDays} days`;
  if (p.schedule === "weekdays") return p.weekdays.map((d) => WEEKDAYS[d]).join(", ");
  return "No schedule";
}

export function describeDue(p: Peptide, today: string): string {
  if (p.nextDue === null) return p.lastDose ? `Last dose ${formatShortDate(p.lastDose)}` : "No doses yet";
  if (p.nextDue !== today) return `Next dose ${formatShortDate(p.nextDue)}`;
  return p.daysLate > 0 ? `Due today, ${p.daysLate} day${p.daysLate === 1 ? "" : "s"} late` : "Due today";
}

// --- Calculator ---

/** What's typed into the calculator. */
export type VialDraft = {
  parts: { name: string; mg: string }[];
  water: string;
  dose: string;
  doseUnit: MassUnit;
  /** For a blend, what the dose counts: all of it, or one peptide (its index). */
  doseOf: "all" | number;
};

export const emptyDraft: VialDraft = {
  parts: [{ name: "", mg: "" }],
  water: "",
  dose: "",
  doseUnit: "mg",
  doseOf: "all",
};

export function draftFor(p: Peptide): VialDraft {
  const vial = p.vials[0];
  return {
    parts: vial.components.map((c) => ({ name: c.name, mg: plain(c.mg) })),
    water: plain(vial.waterMl),
    dose: plain(p.doseMg),
    doseUnit: "mg",
    doseOf: "all",
  };
}

export type CalcResult = {
  components: VialComponent[];
  waterMl: number;
  totalMg: number;
  /** Over the whole vial, whatever the dose was entered as. */
  doseMg: number;
  units: number;
};

/** Null until every number is filled in. */
export function calculate(d: VialDraft): CalcResult | null {
  const components = d.parts.map((p) => ({ name: p.name.trim(), mg: positive(p.mg) ?? 0 }));
  const waterMl = positive(d.water);
  const dose = positive(d.dose);
  if (!waterMl || !dose || components.some((c) => c.mg === 0)) return null;
  const total = totalMg(components);
  const entered = toMg(dose, d.doseUnit);
  const doseMg = d.doseOf === "all" ? entered : (entered * total) / components[d.doseOf].mg;
  return { components, waterMl, totalMg: total, doseMg, units: unitsForMg(doseMg, { totalMg: total, waterMl }) };
}
