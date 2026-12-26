const W = 56;
const H = 24;

/** A tiny trend line. Up always means better. */
export default function Sparkline({ values, lowerIsBetter }: { values: number[]; lowerIsBetter: boolean }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  const xy = values.map((v, i) => {
    const up = range === 0 ? 0.5 : (v - min) / range;
    return [3 + (i / (values.length - 1)) * (W - 6), H - 3 - (lowerIsBetter ? 1 - up : up) * (H - 6)];
  });
  const [endX, endY] = xy[xy.length - 1];

  return (
    <svg width={W} height={H} aria-hidden="true" className="shrink-0 text-iron-400">
      <polyline
        points={xy.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={endX} cy={endY} r={3} fill="currentColor" />
    </svg>
  );
}
