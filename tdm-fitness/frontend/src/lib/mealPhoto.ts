import type { EstimatedItem, NutrientRange } from "./types";
import { fmt } from "./nutrition";
import { loadImage, toCanvas } from "./barcode";

// Plenty to recognise food; a full-size phone photo is slower and costs more.
const MAX_SIDE = 1568;

/**
 * A phone photo as a smaller JPEG data URL. Redrawing it also converts HEIC
 * and drops the photo's metadata, such as where it was taken.
 */
export async function photoToJpeg(file: File): Promise<string> {
  return toCanvas(await loadImage(file), false, MAX_SIDE).toDataURL("image/jpeg", 0.85);
}

export const MACROS = ["calories", "protein", "carbs", "fat"] as const;
export type MacroRanges = Record<(typeof MACROS)[number], NutrientRange>;

/** An item's ranges for a corrected weight. */
export function rangesAt(item: EstimatedItem, grams: number): MacroRanges {
  const f = grams / item.grams;
  const scale = (r: NutrientRange) => ({ low: r.low * f, likely: r.likely * f, high: r.high * f });
  return {
    calories: scale(item.calories),
    protein: scale(item.protein),
    carbs: scale(item.carbs),
    fat: scale(item.fat),
  };
}

/** Whole-plate ranges: every low added up, and every high added up. */
export function sumRanges(items: MacroRanges[]): MacroRanges {
  const sum = (k: keyof MacroRanges) => ({
    low: items.reduce((t, i) => t + i[k].low, 0),
    likely: items.reduce((t, i) => t + i[k].likely, 0),
    high: items.reduce((t, i) => t + i[k].high, 0),
  });
  return { calories: sum("calories"), protein: sum("protein"), carbs: sum("carbs"), fat: sum("fat") };
}

/** "540–760", or just "540" when both ends round to the same number. */
export function fmtRange(r: NutrientRange): string {
  return fmt(r.low) === fmt(r.high) ? fmt(r.low) : `${fmt(r.low)}–${fmt(r.high)}`;
}
