import { useState } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import type { MetricInfo, MetricSeries } from "../lib/types";
import { formatDate, formatMetric, formatShortDate, todayIso } from "../lib/format";
import { addDays } from "../lib/nutrition";
import Card from "./Card";
import Chips from "./Chips";

const RANGES = [
  { id: "1M", name: "1M", days: 30 },
  { id: "3M", name: "3M", days: 91 },
  { id: "1Y", name: "1Y", days: 365 },
  { id: "All", name: "All", days: null },
] as const;

const withUnit = (value: number, m: MetricInfo) => `${formatMetric(value, m.format)} ${m.unit}`.trim();

/** "+30", or "1:00 faster" where a lower number is better. The unit is shown below it. */
function changeText(change: number, m: MetricInfo): string {
  if (change === 0) return "Same";
  const size = formatMetric(Math.abs(change), m.format);
  if (m.lowerIsBetter) return `${size} ${change < 0 ? "faster" : "slower"}`;
  return `${change > 0 ? "+" : "−"}${size}`;
}

/** First vs latest and a chart with records marked, for one lift or activity. */
export default function ProgressPanel({ metrics }: { metrics: MetricSeries[] }) {
  const [metricKey, setMetricKey] = useState<string | null>(null);
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("All");

  const metric = metrics.find((m) => m.key === metricKey) ?? metrics[0];
  if (!metric) return null;

  // Records are judged against everything before them, not just the range shown.
  let best = metric.points[0].value;
  const points = metric.points.map((p, i) => {
    const isRecord = i > 0 && (metric.lowerIsBetter ? p.value < best : p.value > best);
    if (isRecord) best = p.value;
    return { ...p, isRecord };
  });
  const days = RANGES.find((r) => r.id === range)!.days;
  const from = days === null ? "" : addDays(todayIso(), -days);
  const shown = points.filter((p) => p.date >= from);

  const first = points[0];
  const latest = points[points.length - 1];
  const change = latest.value - first.value;
  const better = metric.lowerIsBetter ? change < 0 : change > 0;

  return (
    <Card className="space-y-4">
      {metrics.length > 1 && (
        <Chips
          label="What to chart"
          options={metrics.map((m) => ({ id: m.key, name: m.label }))}
          value={metric.key}
          onChange={setMetricKey}
        />
      )}

      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "First", point: first },
          { label: "Latest", point: latest },
        ].map(({ label, point }) => (
          <div key={label}>
            <p className="text-xs text-chalk-500">{label}</p>
            <p className="text-lg font-bold tabular text-chalk-100">{formatMetric(point.value, metric.format)}</p>
            {point.detail && <p className="text-xs tabular text-chalk-300">{point.detail}</p>}
            <p className="text-xs text-chalk-500">{formatDate(point.date)}</p>
          </div>
        ))}
        <div>
          <p className="text-xs text-chalk-500">Change</p>
          <p className={`text-lg font-bold leading-snug tabular ${better ? "text-emerald-400" : "text-chalk-100"}`}>
            {points.length > 1 ? changeText(change, metric) : "—"}
          </p>
          {metric.unit && <p className="text-xs text-chalk-500">{metric.unit}</p>}
        </div>
      </div>

      {points.length > 1 ? (
        <>
          {shown.length > 1 ? (
            <div>
              <div
                className="h-44"
                role="img"
                aria-label={`${metric.label} from ${withUnit(shown[0].value, metric)} on ${formatDate(
                  shown[0].date
                )} to ${withUnit(latest.value, metric)} on ${formatDate(latest.date)}`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={shown} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
                    <XAxis
                      dataKey="date"
                      tickFormatter={formatShortDate}
                      tick={{ fill: "#8f8d89", fontSize: 11 }}
                      axisLine={{ stroke: "#2a2e33" }}
                      tickLine={false}
                      minTickGap={30}
                    />
                    {/* Flipped where lower is better, so up always means better. */}
                    <YAxis
                      hide
                      reversed={metric.lowerIsBetter}
                      domain={["dataMin", "dataMax"]}
                      padding={{ top: 8, bottom: 8 }}
                    />
                    <Tooltip
                      contentStyle={{ background: "#1f2226", border: "1px solid #2a2e33", borderRadius: 8 }}
                      labelFormatter={(v) => formatDate(v as string)}
                      formatter={(v: number, _name, item) => [
                        `${withUnit(v, metric)}${item.payload.detail ? ` (${item.payload.detail})` : ""}`,
                        item.payload.isRecord ? "New record" : metric.label,
                      ]}
                    />
                    <Line
                      type="linear"
                      dataKey="value"
                      stroke="#7f9cb8"
                      strokeWidth={2}
                      isAnimationActive={false}
                      dot={({ cx, cy, index, payload }) =>
                        payload.isRecord ? (
                          <circle key={index} cx={cx} cy={cy} r={4.5} fill="#e0a530" stroke="#16181b" strokeWidth={1.5} />
                        ) : (
                          <circle key={index} cx={cx} cy={cy} r={shown.length > 40 ? 0 : 2.5} fill="#7f9cb8" />
                        )
                      }
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1 text-xs text-chalk-500">
                <span className="text-pr" aria-hidden="true">
                  ●
                </span>{" "}
                New record{metric.lowerIsBetter && " · higher on the chart is faster"}
              </p>
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-chalk-500">Not enough sessions in this range to chart.</p>
          )}
          <Chips label="Time range" options={RANGES} value={range} onChange={setRange} />
        </>
      ) : (
        <p className="text-sm text-chalk-500">Log it once more to see a chart.</p>
      )}
    </Card>
  );
}
