// Views over a company file for the Research pages. Everything here either picks numbers out of the exported model,
// or is a clearly labelled computation on top of them (reverse DCF), never a typed-in number.
import type { CompanyFile } from "./coverage";
import type { PublicModel, PrivateModel, Row } from "./extract";

export type PublicCompany = CompanyFile & { model: PublicModel };
export type PrivateCompany = CompanyFile & { model: PrivateModel };
export const isPublic = (c: CompanyFile): c is PublicCompany => c.model?.layout === "public";
export const isPrivate = (c: CompanyFile): c is PrivateCompany => c.model?.layout === "private";

export const row = (rows: Row[], label: string) => {
  const r = rows.find((x) => x.label === label);
  if (!r) throw new Error(`row "${label}" not found`);
  return r;
};
export const val = (rows: Row[], label: string, col: string) => row(rows, label)[col] as number;
export const pairVal = (rows: { label: string; value: unknown }[], label: string) => {
  const r = rows.find((x) => x.label === label);
  if (!r) throw new Error(`"${label}" not found`);
  return r.value as number;
};

/** The header strip: everything comes from the Summary sheet, the DCF and the football field. */
export function headline(c: PublicCompany) {
  const m = c.model;
  const [value, price, upside, rating, target] = m.summary.tiles;
  const dcfRange = row(m.football_field, "DCF perpetuity");
  return {
    price: price.value as number, priceDate: c.as_of,
    fairValue: value.value as number, fairValueNote: value.note,
    rangeLow: dcfRange.Low as number, rangeHigh: dcfRange.High as number, rangeBasis: String(dcfRange.Basis ?? ""),
    upside: upside.value as number,
    rating: String(rating.value), ratingRule: rating.note,
    target: target.value as number, targetNote: target.note,
    bear: val(m.dcf.scenarios, "Value per share (perpetuity)", "Bear"),
    base: val(m.dcf.scenarios, "Value per share (perpetuity)", "Base"),
    bull: val(m.dcf.scenarios, "Value per share (perpetuity)", "Bull"),
  };
}

// ---------- Reverse DCF ("what growth is priced in"): computed, not in the workbook ----------

/** The model's own discounting, re-done in code: stub + explicit years + terminal value, using the workbook's
 *  discount factors and its terminal-value-to-final-year-cash-flow ratio. With the model's cash flows this
 *  reproduces the workbook's enterprise value (tested), so the only thing the solver changes is the cash flows. */
export function dcfParts(m: PublicModel) {
  const flows = m.dcf.flows;
  const years = Object.keys(row(flows, "Unlevered FCF")).filter((k) => k !== "label" && k !== "Unit" && k !== "Stub");
  const ufcf = years.map((y) => val(flows, "Unlevered FCF", y));
  const df = years.map((y) => val(flows, "Discount factor", y));
  const stubPv = val(flows, "PV of UFCF", "Stub");
  // present value of the terminal value per unit of final-year cash flow, taken from the workbook itself
  // (it includes the model's growth, WACC and mid-year conventions, so they can't drift from Excel)
  const pvTvRatio = val(m.dcf.bridge, "PV of terminal value", "Perpetuity") / ufcf[ufcf.length - 1];
  const ev = val(m.dcf.bridge, "Enterprise value", "Perpetuity");
  const equity = val(m.dcf.bridge, "Equity value", "Perpetuity");
  const shares = val(m.dcf.bridge, "Diluted shares", "Perpetuity");
  // cash flow of the year before the first explicit year = starting point for the growth solve
  const fcIdx = m.forecast.periods.indexOf(years[0]);
  const selectedUfcf = m.forecast.selected.find((r) => r.label === "Unlevered FCF");
  const startUfcf = fcIdx > 0 && selectedUfcf ? (selectedUfcf[m.forecast.periods[fcIdx - 1]] as number) : NaN;
  return { years, ufcf, df, stubPv, pvTvRatio, ev, equity, shares, bridgeAdj: equity - ev, startUfcf, startYear: m.forecast.periods[fcIdx - 1] };
}

export const evFromFlows = (p: ReturnType<typeof dcfParts>, flows: number[]) =>
  p.stubPv + flows.reduce((s, f, i) => s + f * p.df[i], 0) + flows[flows.length - 1] * p.pvTvRatio;

/** Constant yearly free-cash-flow growth (from the year before the forecast) that makes the DCF equal the price. */
export function reverseDcf(m: PublicModel, price: number) {
  const p = dcfParts(m);
  const marketEv = price * p.shares - p.bridgeAdj;
  // share of the base case's cash flows (all years scaled alike) that the price pays for: works even when cash flow starts negative
  const scale = (marketEv - p.stubPv) / (p.ev - p.stubPv);
  const growth = solveGrowth(p, marketEv);
  return { scale, ...growth, marketEv, price, years: p.years.length, startYear: p.startYear, endYear: p.years[p.years.length - 1], startUfcf: p.startUfcf };
}

function solveGrowth(p: ReturnType<typeof dcfParts>, marketEv: number) {
  const path = (g: number) => p.years.map((_, i) => p.startUfcf * (1 + g) ** (i + 1));
  const f = (g: number) => evFromFlows(p, path(g)) - marketEv;
  let lo = -0.5, hi = 1.0;
  if (!(Number.isFinite(p.startUfcf) && p.startUfcf > 0) || f(lo) > 0 || f(hi) < 0) return { impliedGrowth: null, modelGrowth: null };
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (f(mid) > 0) hi = mid; else lo = mid; }
  const implied = (lo + hi) / 2;
  const n = p.years.length;
  const modelCagr = (p.ufcf[n - 1] / p.startUfcf) ** (1 / n) - 1;
  return { impliedGrowth: implied as number | null, modelGrowth: modelCagr as number | null };
}

/** Revenue growth priced in, read off the model's own three scenarios (linear between neighbouring cases). */
export function impliedRevenueCagr(m: PublicModel, price: number) {
  const v = row(m.dcf.scenarios, "Value per share (perpetuity)");
  const g = m.dcf.scenarios.find((r) => r.label.startsWith("Revenue CAGR"));
  if (!g) return null;
  const pts = (["Bear", "Base", "Bull"] as const).map((k) => ({ k, v: v[k] as number, g: g[k] as number })).sort((a, b) => a.v - b.v);
  if (price <= pts[0].v) return { cagr: null, position: `below the ${pts[0].k.toLowerCase()} case`, label: g.label };
  if (price >= pts[2].v) return { cagr: null, position: `above the ${pts[2].k.toLowerCase()} case`, label: g.label };
  const i = price <= pts[1].v ? 0 : 1;
  const a = pts[i], b = pts[i + 1];
  return { cagr: a.g + ((price - a.v) / (b.v - a.v)) * (b.g - a.g), position: `between the ${a.k.toLowerCase()} and ${b.k.toLowerCase()} cases`, label: g.label };
}

/** A forecast line for each scenario, e.g. scenarioSeries(m, "Total revenue"). */
export function scenarioSeries(m: PublicModel, label: string) {
  const out: Record<"Bear" | "Base" | "Bull", (number | null)[]> = { Bear: [], Base: [], Bull: [] };
  for (const k of ["Bear", "Base", "Bull"] as const) {
    const r = m.forecast.cases[k]?.rows.find((x) => x.label === label);
    out[k] = m.forecast.periods.map((p) => (r && typeof r[p] === "number" ? (r[p] as number) : null));
  }
  return out;
}

/** Revenue by segment from Historicals: rows between "Growth vs prior year" and "Segments less revenue". */
export function segments(m: PublicModel) {
  const h = m.historicals;
  const start = h.findIndex((r) => r.label === "Growth vs prior year");
  const end = h.findIndex((r) => r.label === "Segments less revenue");
  const years = Object.keys(row(h, "Revenue")).filter((k) => /A$/.test(k));
  return { years, rows: h.slice(start + 1, end).map((r) => ({ label: r.label, values: years.map((y) => r[y] as number) })), total: years.map((y) => val(h, "Revenue", y)) };
}

/** Sources referenced by number ("#3", "10, 11") → the source rows. */
export function sourceRefs(m: { sources: { n: number }[] }, ref: unknown) {
  return String(ref ?? "").split(/[,\s]+/).map(Number).filter(Boolean).map((n) => m.sources.find((s) => s.n === n)).filter(Boolean);
}
