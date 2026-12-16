export function toNum(v: unknown): number {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/** Amounts are shown in whole riyals (rounded to the nearest riyal); calculations keep full precision. */
export function money(v: unknown): string {
  const n = Math.round(toNum(v));
  return (n === 0 ? 0 : n).toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export function qty(v: unknown): string {
  return toNum(v).toLocaleString("en-US", { maximumFractionDigits: 3 });
}

export function fmtDate(v: unknown): string {
  if (!v) return "—";
  const s = String(v).slice(0, 10);
  const [y, m, d] = s.split("-");
  if (!y || !m || !d) return s;
  return `${d}/${m}/${y}`;
}

export function fmtDateTime(v: unknown): string {
  if (!v) return "—";
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleString("ar-EG-u-nu-latn", { dateStyle: "short", timeStyle: "short" });
}

export function today(): string {
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + days);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

export type Period = "all" | "today" | "week" | "month" | "year" | "custom";

export const PERIOD_LABELS: Record<Period, string> = {
  all: "كل الفترة",
  today: "اليوم",
  week: "هذا الأسبوع",
  month: "هذا الشهر",
  year: "هذه السنة",
  custom: "فترة محددة",
};

/** Returns [from, to] inclusive ISO dates, or null bounds for "all". */
export function periodRange(period: Period, ref: string = today(), from?: string, to?: string): [string | null, string | null] {
  switch (period) {
    case "today":
      return [ref, ref];
    case "week": {
      // Week starts Saturday (common in Yemen / Arab region).
      const d = new Date(ref + "T00:00:00");
      const diff = (d.getDay() + 1) % 7;
      const start = addDays(ref, -diff);
      return [start, addDays(start, 6)];
    }
    case "month":
      return [ref.slice(0, 7) + "-01", ref.slice(0, 7) + "-31"];
    case "year":
      return [ref.slice(0, 4) + "-01-01", ref.slice(0, 4) + "-12-31"];
    case "custom":
      return [from || null, to || null];
    default:
      return [null, null];
  }
}

export function inRange(date: unknown, range: [string | null, string | null]): boolean {
  const d = String(date ?? "").slice(0, 10);
  if (!d) return range[0] === null && range[1] === null;
  if (range[0] && d < range[0]) return false;
  if (range[1] && d > range[1]) return false;
  return true;
}

export function sum<T>(rows: T[], pick: (r: T) => unknown): number {
  return rows.reduce((acc, r) => acc + toNum(pick(r)), 0);
}

export function toCsv(headers: string[], rows: (string | number)[][]): string {
  const esc = (v: string | number) => {
    let s = String(v ?? "");
    // Neutralize spreadsheet formulas (=, +, -, @, tab, CR) in text; plain numbers like "-1,500" stay numeric.
    if (typeof v !== "number" && /^[=+\-@\t\r]/.test(s) && !/^-?[\d.,\s]+$/.test(s)) s = `'${s}`;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + [headers, ...rows].map((r) => r.map(esc).join(",")).join("\n");
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : filename + ".csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
