import { useState, useEffect } from "react";
import { Clock } from "lucide-react";
import { api } from "../lib/api";
import { FoodEntry } from "../lib/types";

export default function DailyLog() {
  const [entries, setEntries] = useState<FoodEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEntries = async () => {
      try {
        const data = await api.listEntries();
        setEntries(data);
      } catch (err) {
        console.error("Failed to fetch entries:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchEntries();
  }, []);

  // Filter for today's entries.
  // Assumes timestamp is an ISO string.
  const today = new Date().toISOString().split("T")[0];
  const todaysEntries = entries.filter(e => e.timestamp.startsWith(today));

  if (loading) {
    return (
      <div className="p-4">
        <div className="text-center text-chalk-500">Loading today's logs...</div>
      </div>
    );
  }

  return (
    <div className="p-4 pb-24">
      <h1 className="text-xl font-bold text-chalk-100 mb-6">Daily Log</h1>
      <div className="space-y-4">
        {todaysEntries.length === 0 ? (
          <div className="text-center text-chalk-500 py-10">No entries recorded today.</div>
        ) : (
          todaysEntries.map(entry => (
            <div key={entry.id} className="rounded-lg border border-graphite-700 bg-graphite-900 p-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-chalk-100">Entry Log</h3>
                  <p className="text-xs text-chalk-500">
                    {new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <span className="text-chalk-100">{entry.quantity} units</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
