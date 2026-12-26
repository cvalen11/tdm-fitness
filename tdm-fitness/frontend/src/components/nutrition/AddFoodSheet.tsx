import { useEffect, useRef, useState } from "react";
import { Camera, Check, ChevronRight, Pencil, PenLine, ScanLine, Search, Star, Trash2, Zap } from "lucide-react";
import { api, ApiError } from "../../lib/api";
import type { Food, FoodDraft, FoodInput, Meal, RecentFood, SavedMeal } from "../../lib/types";
import { MEAL_LABELS, describeAmount, fmt, foodFacts, foodTitle, foodToInput } from "../../lib/nutrition";
import { readBarcodeFromPhoto, canScanLive } from "../../lib/barcode";
import LiveScanner from "./LiveScanner";
import Sheet from "./Sheet";
import FoodForm from "./FoodForm";
import QuickAddForm from "./QuickAddForm";
import PlatePhoto from "./PlatePhoto";
import ConfirmDialog from "../ConfirmDialog";
import AmountDialog, { type AmountValues } from "./AmountDialog";

type Tab = "recent" | "meals" | "mine" | "online" | "scan";

type FormState = {
  initial: Partial<FoodInput>;
  foodId?: number;
  notice?: string;
  title: string;
  /** After saving: log the food, or just return to the list. */
  then: "log" | "back";
};

const TABS: { id: Tab; label: string }[] = [
  { id: "recent", label: "Recent" },
  { id: "meals", label: "Meals" },
  { id: "mine", label: "Foods" },
  { id: "online", label: "Online" },
  { id: "scan", label: "Scan" },
];

/** Find a food and log it to `meal` on `date`. Stays open for several items. */
export default function AddFoodSheet({
  date,
  meal,
  onClose,
  onLogged,
}: {
  date: string;
  meal: Meal;
  onClose: () => void;
  onLogged: () => void;
}) {
  const [tab, setTab] = useState<Tab>("recent");
  const [logging, setLogging] = useState<{ food: Food; initial: AmountValues } | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [lastLogged, setLastLogged] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [quickAdd, setQuickAdd] = useState(false);
  const [platePhoto, setPlatePhoto] = useState(false);

  function logged(what: string) {
    setLastLogged(what);
    setRefreshKey((k) => k + 1);
    onLogged();
  }

  function startLog(food: Food, initial?: Partial<AmountValues>) {
    setLogging({
      food,
      initial: { amount: initial?.amount ?? 1, unit: initial?.unit ?? "serving", meal: initial?.meal ?? meal },
    });
  }

  function openDraft(draft: FoodDraft) {
    setForm({
      initial: draft,
      title: "Review food",
      notice: draft.incomplete
        ? "Open Food Facts has no calories for this product - fill them in from the label."
        : "From Open Food Facts - check the facts against the label before saving.",
      then: "log",
    });
  }

  return (
    <Sheet title={`Add to ${MEAL_LABELS[meal]}`} onClose={onClose}>
      {lastLogged && (
        <div role="status" className="mb-3 flex items-center gap-2 rounded-lg bg-graphite-800 px-3 py-2 text-sm text-chalk-300">
          <Check size={16} className="text-iron-400" />
          <span className="flex-1 truncate">Added {lastLogged}</span>
          <button onClick={onClose} className="font-medium text-iron-400">
            Done
          </button>
        </div>
      )}

      <button
        onClick={() => setPlatePhoto(true)}
        className="mb-4 flex w-full items-center gap-3 rounded-xl border border-iron-600 bg-graphite-900 px-4 py-3 text-left active:bg-graphite-800"
      >
        <Camera size={22} className="shrink-0 text-iron-400" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-chalk-100">Photo of your plate</span>
          <span className="block text-xs text-chalk-500">Google Gemini estimates the calories and macros</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-chalk-500" aria-hidden="true" />
      </button>

      <div className="mb-4 flex rounded-lg border border-graphite-700 p-0.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            aria-pressed={tab === t.id}
            className={`flex-1 rounded-md py-2 text-sm font-medium ${
              tab === t.id ? "bg-graphite-700 text-chalk-100" : "text-chalk-500"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "recent" && <RecentTab key={refreshKey} onPick={startLog} />}
      {tab === "meals" && (
        <SavedMealsTab
          onPick={async (m) => {
            await api.logSavedMeal(m.id, { date, meal });
            logged(`${m.name} to ${MEAL_LABELS[meal]}`);
          }}
        />
      )}
      {tab === "mine" && (
        <MyFoodsTab
          key={refreshKey}
          onPick={(f) => startLog(f)}
          onEdit={(f) =>
            setForm({ initial: foodToInput(f), foodId: f.id, title: "Edit food", then: "back" })
          }
        />
      )}
      {tab === "online" && (
        <OnlineTab
          onPickDraft={openDraft}
          onPickSaved={async (id) => startLog(await api.getFood(id))}
        />
      )}
      {tab === "scan" && (
        <ScanTab
          onLocal={(f) => startLog(f)}
          onDraft={openDraft}
          onNotFound={(barcode) =>
            setForm({
              initial: { barcode },
              title: "New food",
              notice: "This barcode isn't in Open Food Facts. Enter the facts from the label - next time it scans instantly.",
              then: "log",
            })
          }
        />
      )}

      <div className="mt-6 flex gap-2">
        <button
          onClick={() => setForm({ initial: {}, title: "New food", then: "log" })}
          className="btn-secondary flex flex-1 items-center justify-center gap-2"
        >
          <PenLine size={18} aria-hidden="true" />
          New food
        </button>
        <button
          onClick={() => setQuickAdd(true)}
          className="btn-secondary flex flex-1 items-center justify-center gap-2"
        >
          <Zap size={18} aria-hidden="true" />
          Just calories
        </button>
      </div>

      {quickAdd && (
        <Sheet title="Just calories" onClose={() => setQuickAdd(false)} onBack={() => setQuickAdd(false)} z="z-[45]">
          <QuickAddForm
            date={date}
            meal={meal}
            onLogged={(name) => {
              setQuickAdd(false);
              logged(`${name} to ${MEAL_LABELS[meal]}`);
            }}
          />
        </Sheet>
      )}

      {platePhoto && (
        <Sheet
          title="Photo of your plate"
          onClose={() => setPlatePhoto(false)}
          onBack={() => setPlatePhoto(false)}
          z="z-[45]"
        >
          <PlatePhoto
            date={date}
            meal={meal}
            onLogged={(what) => {
              setPlatePhoto(false);
              logged(what);
            }}
          />
        </Sheet>
      )}

      {form && (
        <Sheet title={form.title} onClose={() => setForm(null)} onBack={() => setForm(null)} z="z-[45]">
          <FoodForm
            initial={form.initial}
            foodId={form.foodId}
            notice={form.notice}
            saveLabel={form.then === "log" ? "Save & continue" : undefined}
            onSaved={(food) => {
              setForm(null);
              setRefreshKey((k) => k + 1);
              if (form.then === "log") startLog(food);
            }}
            onDeleted={() => {
              setForm(null);
              setRefreshKey((k) => k + 1);
            }}
          />
        </Sheet>
      )}

      {logging && (
        <AmountDialog
          title={logging.food.name}
          subtitle={logging.food.brand ?? undefined}
          perServing={foodFacts(logging.food)}
          servingLabel={logging.food.servingLabel}
          servingGrams={logging.food.servingGrams === null ? null : Number(logging.food.servingGrams)}
          initial={logging.initial}
          submitLabel="Add"
          onCancel={() => setLogging(null)}
          onSubmit={async (v) => {
            await api.logFood({ date, foodId: logging.food.id, ...v });
            setLogging(null);
            logged(`${logging.food.name} to ${MEAL_LABELS[v.meal]}`);
          }}
          extra={
            <button
              onClick={() => {
                const f = logging.food;
                setLogging(null);
                setForm({ initial: foodToInput(f), foodId: f.id, title: "Edit food", then: "log" });
              }}
              className="mt-1 w-full py-2 text-sm text-chalk-500"
            >
              Edit this food's nutrition facts
            </button>
          }
        />
      )}
    </Sheet>
  );
}

function FoodRow({
  food,
  detail,
  onClick,
  onEdit,
}: {
  food: { name: string; brand: string | null; isFavorite?: boolean };
  detail: string;
  onClick: () => void;
  onEdit?: () => void;
}) {
  return (
    <div className="flex items-center rounded-lg border border-graphite-700 bg-graphite-900">
      <button onClick={onClick} className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2.5 text-left">
        {food.isFavorite && <Star size={14} className="shrink-0 fill-pr text-pr" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-chalk-100">{foodTitle(food)}</p>
          <p className="truncate text-xs text-chalk-500">{detail}</p>
        </div>
        {!onEdit && <ChevronRight size={18} className="shrink-0 text-chalk-500" />}
      </button>
      {onEdit && (
        <button onClick={onEdit} className="p-3 text-chalk-500" aria-label="Edit food">
          <Pencil size={16} />
        </button>
      )}
    </div>
  );
}

const savedDetail = (f: Food) => `${fmt(Number(f.calories))} kcal · ${f.servingLabel}`;

function RecentTab({ onPick }: { onPick: (f: Food, initial?: Partial<AmountValues>) => void }) {
  const [recent, setRecent] = useState<RecentFood[] | null>(null);
  const [favorites, setFavorites] = useState<Food[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.recentFoods(), api.listFoods({ favorites: true })])
      .then(([r, f]) => {
        setRecent(r);
        setFavorites(f);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (!recent) return <p className="text-sm text-chalk-500">Loading…</p>;
  if (recent.length === 0 && favorites.length === 0) {
    return (
      <p className="text-sm text-chalk-500">
        Nothing here yet. Foods you log show up here for one-tap re-logging - scan, search, or enter a new food to
        add your first.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {favorites.length > 0 && (
        <div>
          <p className="field-label">Favorites</p>
          <div className="space-y-1.5">
            {favorites.map((f) => (
              <FoodRow key={f.id} food={f} detail={savedDetail(f)} onClick={() => onPick(f)} />
            ))}
          </div>
        </div>
      )}
      {recent.length > 0 && (
        <div>
          <p className="field-label">Recent</p>
          <div className="space-y-1.5">
            {recent.map((f) => (
              <FoodRow
                key={f.id}
                food={f}
                detail={
                  f.lastUse
                    ? `Last: ${describeAmount(f.lastUse.amount, f.lastUse.unit)} · ${fmt(Number(f.calories))} kcal/serving`
                    : savedDetail(f)
                }
                // Re-log with last time's amount, but into the current meal.
                onClick={() => onPick(f, f.lastUse ? { amount: f.lastUse.amount, unit: f.lastUse.unit } : undefined)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Saved meals: tap to log every item at once. */
function SavedMealsTab({ onPick }: { onPick: (m: SavedMeal) => Promise<void> }) {
  const [meals, setMeals] = useState<SavedMeal[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<SavedMeal | null>(null);

  function reload() {
    api.savedMeals().then(setMeals).catch((e) => setError(e.message));
  }
  useEffect(reload, []);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {error && (
        <p role="alert" className="mb-3 text-sm text-red-400">
          {error}
        </p>
      )}
      {!meals && !error && <p className="text-sm text-chalk-500">Loading…</p>}
      {meals?.length === 0 && (
        <p className="text-sm text-chalk-500">
          No saved meals yet. Log a meal, then tap its bookmark on the Food page to save it for one-tap logging.
        </p>
      )}
      <div className="space-y-1.5">
        {meals?.map((m) => (
          <div key={m.id} className="flex items-center rounded-lg border border-graphite-700 bg-graphite-900">
            <button
              onClick={() => run(() => onPick(m))}
              disabled={busy}
              className="min-w-0 flex-1 px-3 py-2.5 text-left disabled:opacity-50"
            >
              <span className="block truncate text-chalk-100">{m.name}</span>
              <span className="block truncate text-xs text-chalk-500">
                {fmt(m.totals.calories)} kcal · {m.itemNames.join(", ")}
              </span>
            </button>
            <button
              onClick={() => setToDelete(m)}
              className="flex h-11 w-11 shrink-0 items-center justify-center text-chalk-500"
              aria-label={`Delete saved meal ${m.name}`}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>
      <ConfirmDialog
        open={toDelete !== null}
        title={`Delete "${toDelete?.name}"?`}
        message="It's removed from your saved meals. Days you already logged it on keep their entries."
        onConfirm={() => {
          const id = toDelete!.id;
          setToDelete(null);
          run(async () => {
            await api.deleteSavedMeal(id);
            reload();
          });
        }}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

function MyFoodsTab({ onPick, onEdit }: { onPick: (f: Food) => void; onEdit: (f: Food) => void }) {
  const [q, setQ] = useState("");
  const [foods, setFoods] = useState<Food[] | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      api.listFoods({ q: q.trim() }).then(setFoods).catch(() => setFoods([]));
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div>
      <div className="relative mb-3">
        <Search size={16} className="absolute left-3 top-3.5 text-chalk-500" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your foods" aria-label="Search your foods" className="field pl-9" />
      </div>
      {foods === null ? (
        <p className="text-sm text-chalk-500">Loading…</p>
      ) : foods.length === 0 ? (
        <p className="text-sm text-chalk-500">
          {q ? "No saved foods match." : "No saved foods yet. Foods you scan, search or enter are saved here."}
        </p>
      ) : (
        <div className="space-y-1.5">
          {foods.map((f) => (
            <FoodRow key={f.id} food={f} detail={savedDetail(f)} onClick={() => onPick(f)} onEdit={() => onEdit(f)} />
          ))}
        </div>
      )}
    </div>
  );
}

function OnlineTab({
  onPickDraft,
  onPickSaved,
}: {
  onPickDraft: (d: FoodDraft) => void;
  onPickSaved: (id: number) => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<FoodDraft[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search() {
    if (q.trim().length < 2) return;
    setBusy(true);
    setError(null);
    try {
      setResults(await api.searchOnline(q.trim()));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <form
        className="mb-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="e.g. chobani greek yogurt"
          aria-label="Search online for a food"
          className="field flex-1"
          enterKeyHint="search"
        />
        <button type="submit" disabled={busy || q.trim().length < 2} className="btn-primary px-4">
          {busy ? "…" : "Search"}
        </button>
      </form>
      <p className="mb-3 text-xs text-chalk-500">
        Searches Open Food Facts, a free public database. Including the brand helps.
      </p>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {results && results.length === 0 && <p className="text-sm text-chalk-500">No products found.</p>}
      {results && results.length > 0 && (
        <div className="space-y-1.5">
          {results.map((d, i) => (
            <FoodRow
              key={`${d.barcode}-${i}`}
              food={d}
              detail={`${fmt(d.calories)} kcal · ${d.servingLabel}${d.existingFoodId ? " · saved" : ""}`}
              onClick={() => (d.existingFoodId ? onPickSaved(d.existingFoodId) : onPickDraft(d))}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ScanTab({
  onLocal,
  onDraft,
  onNotFound,
}: {
  onLocal: (f: Food) => void;
  onDraft: (d: FoodDraft) => void;
  onNotFound: (barcode: string) => void;
}) {
  // Live camera scanning needs HTTPS; over plain HTTP fall back to a photo.
  const live = canScanLive();
  const [mode, setMode] = useState<"live" | "photo">(live ? "live" : "photo");
  const [scanning, setScanning] = useState(live);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function lookup(barcode: string) {
    setStatus(`Looking up ${barcode}…`);
    try {
      const result = await api.lookupBarcode(barcode);
      setStatus(null);
      if (result.found === "local") onLocal(result.food);
      else onDraft(result.draft);
    } catch (e) {
      setStatus(null);
      if (e instanceof ApiError && e.status === 404) onNotFound(barcode);
      else setError(e instanceof Error ? e.message : "Lookup failed");
    }
  }

  function scanAgain() {
    setError(null);
    setStatus(null);
    setMode("live");
    setScanning(true);
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    setStatus("Reading barcode…");
    try {
      const barcode = await readBarcodeFromPhoto(file);
      if (!barcode) {
        setStatus(null);
        setError("Couldn't find a barcode in that photo. Try again closer, straight on and in good light - or type the number below.");
        return;
      }
      setCode(barcode);
      await lookup(barcode);
    } catch {
      setStatus(null);
      setError("Couldn't read that photo. Try again, or type the number below.");
    } finally {
      setBusy(false);
      // Let the same photo be chosen again.
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div>
      {mode === "live" && scanning && (
        <LiveScanner
          onDetected={(barcode) => {
            setScanning(false);
            setCode(barcode);
            setError(null);
            lookup(barcode);
          }}
          onError={(message) => {
            setScanning(false);
            setMode("photo");
            setError(message);
          }}
        />
      )}

      {mode === "live" && !scanning && (
        <button
          onClick={scanAgain}
          className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-iron-600 py-8 text-iron-400 active:bg-graphite-800"
        >
          <ScanLine size={32} />
          <span className="font-medium">Scan another barcode</span>
        </button>
      )}

      {mode === "photo" && (
        <label
          className={`flex w-full cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-iron-600 py-8 text-iron-400 active:bg-graphite-800 ${
            busy ? "pointer-events-none opacity-50" : ""
          }`}
        >
          <Camera size={32} />
          <span className="font-medium">Take a photo of the barcode</span>
          <span className="text-xs text-chalk-500">Fill the frame with the barcode, straight on</span>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => onPhoto(e.target.files?.[0])}
          />
        </label>
      )}

      {status && <p className="mt-3 text-center text-sm text-chalk-300">{status}</p>}
      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

      <div className="mt-2 text-center text-xs">
        {mode === "live" ? (
          <button onClick={() => { setScanning(false); setMode("photo"); }} className="text-chalk-500 underline">
            Use a photo instead
          </button>
        ) : live ? (
          <button onClick={scanAgain} className="text-iron-400 underline">
            Back to live scanning
          </button>
        ) : (
          <p className="text-chalk-500">
            Live scanning works when the app is opened over https://
          </p>
        )}
      </div>

      <form
        className="mt-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (/^\d{6,32}$/.test(code)) {
            setError(null);
            lookup(code);
          } else setError("Enter the digits under the barcode (6 or more).");
        }}
      >
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          inputMode="numeric"
          placeholder="Or type the barcode number"
          aria-label="Barcode number"
          className="field flex-1 tabular"
        />
        <button type="submit" disabled={busy || !code} className="btn-primary px-4">
          Look up
        </button>
      </form>
    </div>
  );
}
