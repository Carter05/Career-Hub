// Number formatting for Research and Terminal. Formatting only rounds for display; the stored numbers stay exact.
export type Cellish = string | number | boolean | null | undefined;

const nf = (d: number) => new Intl.NumberFormat("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

export const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** 187.5046 → "US$187.50" */
export const money = (v: Cellish, cur = "US$", d = 2) => (isNum(v) ? `${v < 0 ? "−" : ""}${cur}${nf(d).format(Math.abs(v))}` : dash(v));
/** 0.4932 → "+49.3%" (signed) or "49.3%" */
export const pct = (v: Cellish, d = 1, signed = false) =>
  isNum(v) ? `${signed && v > 0 ? "+" : v < 0 ? "−" : ""}${nf(d).format(Math.abs(v * 100))}%` : dash(v);
/** 11.176 → "11.2x" */
export const mult = (v: Cellish, d = 1) => (isNum(v) ? `${nf(d).format(v)}x` : dash(v));
/** plain number with thousands separators */
export const num = (v: Cellish, d = 0) => (isNum(v) ? `${v < 0 ? "−" : ""}${nf(d).format(Math.abs(v))}` : dash(v));
/** Millions → "US$215.9bn" / "US$812m" */
export function big(vMillions: Cellish, cur = "US$") {
  if (!isNum(vMillions)) return dash(vMillions);
  const a = Math.abs(vMillions), s = vMillions < 0 ? "−" : "";
  if (a >= 1_000_000) return `${s}${cur}${nf(2).format(a / 1_000_000)}tn`;
  if (a >= 1_000) return `${s}${cur}${nf(1).format(a / 1_000)}bn`;
  return `${s}${cur}${nf(0).format(a)}m`;
}
const dash = (v: Cellish) => (v == null || v === "" ? "–" : String(v));

/** Format a value by the unit label the workbook gives it ("%", "x", "M", "US$", "000", "yrs", "days", "#"). */
export function byUnit(v: Cellish, unit?: string, cur = "US$"): string {
  if (!isNum(v)) return dash(v);
  switch ((unit ?? "").trim()) {
    case "%": case "% rev": return pct(v);
    case "x": return mult(v);
    case "US$": case "C$": case "$": return money(v, unit === "C$" ? "C$" : cur);
    case "M": case "000": case "000 (home currency)": return num(v);
    case "yrs": return num(v, 2);
    case "days": case "#": return num(v);
    default: return Math.abs(v) < 10 && !Number.isInteger(v) ? num(v, 2) : num(v);
  }
}

/** "2026-12-10" → "10 Dec 2026" */
export function longDate(iso: string | null | undefined) {
  if (!iso) return "–";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`;
}
/** Forecast column keys carry a second line with the months: "FY2028E\n(Feb-27–Jan-28)" → "FY2028E" */
export const shortPeriod = (k: string) => k.split("\n")[0];
/** Short axis label for millions: 2_000_000 → "$2tn", 812_000 → "$812bn", 450 → "$450m" */
export function axisBig(vMillions: number, cur = "$") {
  const a = Math.abs(vMillions), s = vMillions < 0 ? "−" : "";
  const r = (x: number) => (Number.isInteger(+x.toFixed(1)) ? x.toFixed(0) : x.toFixed(1));
  if (a >= 1_000_000) return `${s}${cur}${r(a / 1_000_000)}tn`;
  if (a >= 1_000) return `${s}${cur}${r(a / 1_000)}bn`;
  return `${s}${cur}${r(a)}m`;
}
