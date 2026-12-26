/** A row of buttons where one is selected. */
export default function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: T; name: string }[];
  value: T | null;
  onChange: (id: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-full border px-3 py-2 text-sm font-medium ${
            value === o.id ? "border-iron-500 bg-iron-500 text-graphite-950" : "border-graphite-700 text-chalk-300"
          }`}
        >
          {o.name}
        </button>
      ))}
    </div>
  );
}
