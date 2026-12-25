import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { api } from "../lib/api";
import type { WeightEntry, DashboardStats } from "../lib/types";
import { formatDate, formatShortDate, todayIso, num } from "../lib/format";
import Card from "../components/Card";
import ConfirmDialog from "../components/ConfirmDialog";

export default function Weight() {
  const [entries, setEntries] = useState<WeightEntry[] | null>(null);
  const [history, setHistory] = useState<DashboardStats["weight"]["history"] | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newDate, setNewDate] = useState(todayIso());
  const [newWeight, setNewWeight] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  function reload() {
    api.listWeight().then(setEntries).catch((e) => setError(e.message));
    // Reuse the backend's rolling-average calculation rather than
    // duplicating that math here.
    api.dashboard(todayIso()).then((d) => setHistory(d.weight.history)).catch(() => {});
  }

  useEffect(reload, []);

  async function addEntry() {
    const w = Number(newWeight);
    if (!newDate || Number.isNaN(w) || w <= 0) return setActionError("Enter a date and a weight.");
    setActionError(null);
    try {
      await api.createWeightEntry({ date: newDate, weight: w, notes: newNotes || undefined });
    } catch (e) {
      return setActionError(`Not saved: ${e instanceof Error ? e.message : "try again"}`);
    }
    setNewWeight("");
    setNewNotes("");
    setShowAdd(false);
    reload();
  }

  async function deleteEntry(id: number) {
    setDeleteTarget(null);
    setActionError(null);
    try {
      await api.deleteWeightEntry(id);
    } catch (e) {
      return setActionError(`Couldn't delete: ${e instanceof Error ? e.message : "try again"}`);
    }
    reload();
  }

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!entries) return <p className="p-6 text-chalk-500">Loading...</p>;

  return (
    <div className="p-4 pb-24">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-chalk-100">Weight</h1>
        <button
          onClick={() => setShowAdd((v) => !v)}
          className="flex items-center gap-1 rounded-lg border border-iron-600 px-3 py-1.5 text-sm text-iron-400"
        >
          <Plus size={16} />
          Log weight
        </button>
      </div>

      {actionError && (
        <p role="alert" className="mb-3 text-sm text-red-400">
          {actionError}
        </p>
      )}

      {showAdd && (
        <Card className="mb-4">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              aria-label="Date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="rounded-lg border border-graphite-700 bg-graphite-800 p-3 text-chalk-100"
            />
            <input
              type="number"
              inputMode="decimal"
              value={newWeight}
              onChange={(e) => setNewWeight(e.target.value)}
              placeholder="Weight (lb)"
              aria-label="Weight in pounds"
              className="rounded-lg border border-graphite-700 bg-graphite-800 p-3 text-chalk-100 placeholder:text-chalk-500"
            />
          </div>
          <input
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            placeholder="Notes (optional)"
            aria-label="Notes (optional)"
            className="mt-2 w-full rounded-lg border border-graphite-700 bg-graphite-800 p-3 text-chalk-100 placeholder:text-chalk-500"
          />
          <button
            onClick={addEntry}
            className="mt-3 w-full rounded-lg bg-iron-500 py-2.5 font-medium text-graphite-950"
          >
            Save
          </button>
        </Card>
      )}

      {history && history.length > 1 && (
        <Card className="mb-4">
          <div className="h-40" role="img" aria-label="Weight over time">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history}>
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  tick={{ fill: "#8f8d89", fontSize: 11 }}
                  axisLine={{ stroke: "#2a2e33" }}
                  tickLine={false}
                  minTickGap={30}
                />
                <YAxis hide domain={["dataMin - 2", "dataMax + 2"]} />
                <Tooltip
                  contentStyle={{ background: "#1f2226", border: "1px solid #2a2e33", borderRadius: 8 }}
                  labelFormatter={(v) => formatShortDate(v as string)}
                />
                <Line type="monotone" dataKey="rollingAverage" stroke="#7f9cb8" strokeWidth={2} dot={false} />
                <Line
                  type="monotone"
                  dataKey="weight"
                  stroke="#5c7fa0"
                  strokeWidth={1}
                  strokeOpacity={0.4}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <div className="space-y-2">
        {entries.map((entry) => (
          <Card key={entry.id} className="flex items-center justify-between">
            <div>
              <p className="tabular font-medium text-chalk-100">
                {num(entry.weight)} lb
              </p>
              <p className="text-xs text-chalk-500">
                {formatDate(entry.date)}
                {entry.notes ? ` - ${entry.notes}` : ""}
              </p>
            </div>
            <button
              onClick={() => setDeleteTarget(entry.id)}
              className="-m-2 flex h-11 w-11 items-center justify-center text-chalk-500 active:text-red-400"
              aria-label={`Delete ${formatDate(entry.date)} entry`}
            >
              <Trash2 size={18} />
            </button>
          </Card>
        ))}
        {entries.length === 0 && (
          <p className="text-sm text-chalk-500">No weight entries yet.</p>
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this entry?"
        message="This weight entry will be permanently removed."
        onConfirm={() => deleteTarget !== null && deleteEntry(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
