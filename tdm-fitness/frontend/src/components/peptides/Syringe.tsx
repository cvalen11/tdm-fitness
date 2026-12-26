import { formatUnits } from "../../lib/peptides";

const LEFT = 34;
const WIDTH = 250;

/** A 100-unit insulin syringe, filled to the amount to draw. */
export default function Syringe({ units }: { units: number }) {
  const x = (u: number) => LEFT + (u / 100) * WIDTH;
  const fill = Math.min(units, 100);
  return (
    <svg
      viewBox="0 0 340 74"
      className="w-full"
      role="img"
      aria-label={units > 100 ? "More than a 100-unit syringe holds" : `Syringe filled to ${formatUnits(units)}`}
    >
      <g className="fill-chalk-500">
        <rect x="2" y="27" width="20" height="2" />
        <rect x="22" y="20" width="12" height="16" rx="2" />
        <rect x="288" y="8" width="4" height="40" rx="2" />
        <rect x="292" y="25" width="38" height="6" />
        <rect x="330" y="12" width="5" height="32" rx="2" />
      </g>
      <rect x={LEFT} y="12" width={WIDTH + 4} height="32" rx="3" className="fill-graphite-800" />
      <rect x={LEFT} y="12" width={x(fill) - LEFT} height="32" className="fill-iron-500" />
      <rect x={x(fill) - 1.5} y="9" width="3" height="38" rx="1" className="fill-chalk-100" />
      <rect x={LEFT} y="12" width={WIDTH + 4} height="32" rx="3" fill="none" className="stroke-chalk-500" />
      {Array.from({ length: 51 }, (_, i) => i * 2).map((u) => (
        <line
          key={u}
          x1={x(u)}
          x2={x(u)}
          y1={u % 10 === 0 ? 30 : 37}
          y2="44"
          className="stroke-chalk-300"
          strokeWidth={u % 10 === 0 ? 1.2 : 0.6}
        />
      ))}
      {Array.from({ length: 10 }, (_, i) => (i + 1) * 10).map((u) => (
        <text key={u} x={x(u)} y="62" textAnchor="middle" fontSize="11" className="tabular fill-chalk-300">
          {u}
        </text>
      ))}
    </svg>
  );
}
