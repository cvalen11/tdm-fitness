import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bookmark, ChevronLeft, ChevronRight, Copy, Plus, Target } from "lucide-react";
import { api } from "../lib/api";
import type { FoodEntry, Meal, NutritionDay } from "../lib/types";
import { todayIso, formatDate } from "../lib/format";
import { MEAL_LABELS, addDays, describeAmount, fmt, mealForNow, scaleFacts } from "../lib/nutrition";
import Card from "../components/Card";
import AddFoodSheet from "../components/nutrition/AddFoodSheet";
import AmountDialog from "../components/nutrition/AmountDialog";
import GoalBars from "../components/nutrition/GoalBars";
import SaveMealDialog from "../components/nutrition/SaveMealDialog";

export default function Food() {
  const [params, setParams] = useSearchParams();
  const today = todayIso();
  const date = params.get("date") ?? today;

  const [day, setDay] = useState<NutritionDay | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [addingTo, setAddingTo] = useState<Meal | null>(null);
  const [editing, setEditing] = useState<FoodEntry | null>(null);
  const [savingMeal, setSavingMeal] = useState<Meal | null>(null);
  const [copyMsg, setCopyMsg] = useState<string | null>(null);

  function reload() {
    api
      .nutritionDay(date)
      .then((d) => {
        setDay(d);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }

  useEffect(() => {
    setDay(null);
    setCopyMsg(null);
    reload();
  }, [date]);

  function goTo(d: string) {
    setParams(d === today ? {} : { date: d });
  }

  async function copyFromYesterday(meal: Meal) {
    try {
      const { copied } = await api.copyMeal({ fromDate: addDays(date, -1), toDate: date, meal });
      setCopyMsg(`Copied ${copied} item${copied === 1 ? "" : "s"} from yesterday's ${MEAL_LABELS[meal].toLowerCase()}.`);
      reload();
    } catch (e) {
      setCopyMsg(e instanceof Error ? e.message : "Copy failed");
    }
  }

  const label = date === today ? "Today" : date === addDays(today, -1) ? "Yesterday" : formatDate(date);

  return (
    // Extra bottom padding so the floating "Log food" button never covers the last meal.
    <div className="space-y-4 p-4 pb-40">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-chalk-100">Food</h1>
        <Link to="/food/goals" className="flex items-center gap-1.5 text-sm text-iron-400">
          <Target size={18} />
          Goals
        </Link>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-graphite-700 bg-graphite-900 px-2 py-1.5">
        <button onClick={() => goTo(addDays(date, -1))} className="p-2 text-chalk-300" aria-label="Previous day">
          <ChevronLeft size={20} />
        </button>
        <label className="relative flex-1 text-center">
          <span className="font-semibold text-chalk-100">{label}</span>
          {/* Invisible native date picker over the label for jumping to any day. */}
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && goTo(e.target.value)}
            className="absolute inset-0 opacity-0"
            aria-label="Pick a date"
          />
        </label>
        <button
          onClick={() => goTo(addDays(date, 1))}
          disabled={date >= today}
          className="p-2 text-chalk-300 disabled:opacity-30"
          aria-label="Next day"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {error && <p className="text-red-400">{error}</p>}
      {!day && !error && <p className="text-chalk-500">Loading…</p>}

      {day && (
        <>
          <Card>
            <GoalBars totals={day.totals} goals={day.goals} />
          </Card>

          {copyMsg && <p role="status" className="text-sm text-chalk-500">{copyMsg}</p>}

          {day.meals.map(({ meal, entries, totals }) => (
            <Card key={meal} className="p-0">
              <div className="flex items-center justify-between px-4 pb-2 pt-3">
                <div>
                  <p className="font-semibold text-chalk-100">{MEAL_LABELS[meal]}</p>
                  <p className="text-xs tabular text-chalk-500">
                    {entries.length
                      ? `${fmt(totals.calories)} kcal · P ${fmt(totals.protein)} · C ${fmt(totals.carbs)} · F ${fmt(totals.fat)}`
                      : "Nothing logged"}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {entries.length === 0 && (
                    <button
                      onClick={() => copyFromYesterday(meal)}
                      className="rounded-lg p-2 text-chalk-500"
                      aria-label={`Copy yesterday's ${MEAL_LABELS[meal]}`}
                      title="Copy from yesterday"
                    >
                      <Copy size={18} />
                    </button>
                  )}
                  {entries.length > 0 && (
                    <button
                      onClick={() => setSavingMeal(meal)}
                      className="rounded-lg p-2.5 text-chalk-500"
                      aria-label={`Save ${MEAL_LABELS[meal]} as a meal`}
                      title="Save as a meal"
                    >
                      <Bookmark size={18} />
                    </button>
                  )}
                  <button
                    onClick={() => setAddingTo(meal)}
                    className="rounded-lg border border-iron-600 p-2 text-iron-400"
                    aria-label={`Add to ${MEAL_LABELS[meal]}`}
                  >
                    <Plus size={18} />
                  </button>
                </div>
              </div>
              {entries.length > 0 && (
                <ul className="border-t border-graphite-700">
                  {entries.map((e) => (
                    <li key={e.id}>
                      <button
                        onClick={() => setEditing(e)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left active:bg-graphite-800"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm text-chalk-100">{e.foodName}</p>
                          <p className="text-xs text-chalk-500">
                            {describeAmount(e.amount, e.unit, e.food?.servingLabel)}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm tabular text-chalk-300">{fmt(Number(e.calories))}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </>
      )}

      {addingTo && (
        <AddFoodSheet
          date={date}
          meal={addingTo}
          onClose={() => setAddingTo(null)}
          onLogged={reload}
        />
      )}

      {savingMeal && (
        <SaveMealDialog
          date={date}
          meal={savingMeal}
          onClose={() => setSavingMeal(null)}
          onSaved={(name) => {
            setSavingMeal(null);
            setCopyMsg(`Saved "${name}". Find it under Meals when you add food.`);
          }}
        />
      )}

      {editing && <EditEntry entry={editing} onDone={() => { setEditing(null); reload(); }} />}

      {/* Quick add for the meal that fits the time of day. */}
      {day && !addingTo && !editing && date === today && (
        <button
          onClick={() => setAddingTo(mealForNow())}
          className="fixed bottom-24 right-4 z-10 flex items-center gap-2 rounded-full bg-iron-500 px-5 py-3 font-semibold text-graphite-950 shadow-lg"
        >
          <Plus size={20} />
          Log food
        </button>
      )}
    </div>
  );
}

/** Edit or remove a logged entry, working from its own snapshot. */
function EditEntry({ entry, onDone }: { entry: FoodEntry; onDone: () => void }) {
  const servings = Number(entry.servings);
  const perServing = scaleFacts(
    {
      calories: Number(entry.calories),
      protein: Number(entry.protein),
      carbs: Number(entry.carbs),
      fat: Number(entry.fat),
      fiber: entry.fiber === null ? null : Number(entry.fiber),
      sugar: entry.sugar === null ? null : Number(entry.sugar),
    },
    servings > 0 ? 1 / servings : 0
  );
  // Gram weight: the food's, or (if it was deleted) derived from this entry.
  const servingGrams = entry.food?.servingGrams
    ? Number(entry.food.servingGrams)
    : entry.unit === "g" && servings > 0
    ? Number(entry.amount) / servings
    : null;

  return (
    <AmountDialog
      title={entry.foodName}
      perServing={perServing}
      servingLabel={entry.food?.servingLabel ?? "1 serving"}
      servingGrams={servingGrams}
      initial={{ amount: Number(entry.amount), unit: entry.unit, meal: entry.meal }}
      submitLabel="Save"
      onCancel={onDone}
      onSubmit={async (v) => {
        await api.updateEntry(entry.id, v);
        onDone();
      }}
      onDelete={async () => {
        await api.deleteEntry(entry.id);
        onDone();
      }}
    />
  );
}
