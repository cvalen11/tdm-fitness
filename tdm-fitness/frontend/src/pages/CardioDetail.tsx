import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../lib/api";
import type { Activity, CardioSession, CardioStats } from "../lib/types";
import BackButton from "../components/BackButton";
import CardioCard from "../components/CardioCard";
import CardioSheet from "../components/CardioSheet";
import ProgressPanel from "../components/ProgressPanel";

export default function CardioDetail() {
  const { activity } = useParams();
  const [stats, setStats] = useState<CardioStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<CardioSession | null>(null);

  const load = useCallback(() => {
    api
      .cardioStats(activity as Activity)
      .then(setStats)
      .catch((e) => setError(e.message));
  }, [activity]);
  useEffect(load, [load]);

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!stats) return <p className="p-6 text-chalk-500">Loading…</p>;

  const sessions = [...stats.sessions].reverse();

  return (
    <div className="p-4 pb-24">
      <BackButton />
      <h1 className="text-xl font-bold text-chalk-100">{stats.name}</h1>
      <p className="mb-4 text-sm text-chalk-500">Cardio</p>

      <ProgressPanel metrics={stats.metrics} />

      <h2 className="mb-2 mt-4 text-xs uppercase tracking-wide text-chalk-500">Every session</h2>
      <div className="space-y-2">
        {sessions.map((s) => (
          <CardioCard key={s.id} session={s} onOpen={() => setEditing(s)} />
        ))}
        {sessions.length === 0 && <p className="text-sm text-chalk-500">Nothing logged for this yet.</p>}
      </div>

      {editing && (
        <CardioSheet
          session={editing}
          past={sessions}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
}
