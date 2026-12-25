const PLATES = [45, 35, 25, 10, 5, 2.5];

/**
 * Plates for each side of the bar, heaviest first. `leftover` is the part of
 * the total that standard plates can't make (0 when it loads exactly).
 */
export function platesPerSide(total: number, bar: number): { plates: number[]; leftover: number } {
  let side = Math.max(0, (total - bar) / 2);
  const plates: number[] = [];
  for (const p of PLATES) {
    while (side >= p) {
      plates.push(p);
      side -= p;
    }
  }
  return { plates, leftover: Math.round(side * 2 * 100) / 100 };
}
