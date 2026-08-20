export function todayIso(): string {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 10);
}

export function formatDate(iso: string): string {
  // Parsed manually (not `new Date(iso)`) to avoid UTC-vs-local off-by-one
  // day shifts for plain YYYY-MM-DD values.
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function num(value: string | number): number {
  return typeof value === "string" ? Number(value) : value;
}

export function formatWeight(value: string | number): string {
  const n = num(value);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}
