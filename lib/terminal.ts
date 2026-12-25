// Terminal data, built at build time on the server from the exported models and the source-tagged files in data/terminal/.
// Rule: model numbers are shown as "model"; anything calculated here is labelled "computed" (never presented as the model's).
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, loadCoverage, loadCompany, type CoverageEntry, type Status } from "./coverage";
import { isPublic, isPrivate, headline, reverseDcf, val, row, type PublicCompany } from "./research";
import { simulate, seedFrom, PCTS, type McResult } from "./montecarlo";
import type { Bar } from "./prices";

export type ForecastRow = { label: string; value: number | null; kind: "model" | "computed"; note: string; unit?: "money" | "pct" };
export type Catalyst = { ticker: string; event: string; date: string; earnings: boolean };
export type TerminalCompany = {
  ticker: string; name: string; kind: "public"; status: Status; themes: string[]; exchange: string; currency: string; asOf: string;
  price: number; priceDate: string; bars: Bar[];
  change1d: number | null; change1m: number | null; changeYtd: number | null;
  fair: { bear: number; base: number; bull: number; low: number; high: number };
  upside: number; rating: string; target: number;
  hi52: number; lo52: number;
  street: { low: number; median: number; high: number; buy: number; hold: number; sell: number; consensus: string };
  mc: McResult; forecast: ForecastRow[]; catalysts: Catalyst[];
};
export type PrivateSummary = { ticker: string; name: string; kind: "private"; status: Status; themes: string[]; asOf: string; currency: string; units: string;
  equity: { low: number; mid: number; high: number } };

const pctChange = (a: number | undefined, b: number | undefined) => (a && b ? b / a - 1 : null);

function barsOf(c: PublicCompany): Bar[] {
  return (c.model.stock.prices as [string, number][]).map(([date, close]) => ({ date, close }));
}
function changeOver(bars: Bar[], days: number) {
  if (bars.length < 2) return null;
  const last = bars.at(-1)!, cutoff = new Date(Date.parse(last.date) - days * 864e5).toISOString().slice(0, 10);
  const from = [...bars].reverse().find((b) => b.date <= cutoff);
  return pctChange(from?.close, last.close);
}

export function buildPublic(c: PublicCompany, cov: CoverageEntry): TerminalCompany {
  const asOf = c.as_of ?? "";
  const m = c.model, h = headline(c), pp = m.price_projection as typeof m.price_projection & {
    cost_of_equity: number; dividend_per_share: number; scenario_weights: { Bear: number; Base: number; Bull: number } };
  const bars = barsOf(c);
  const stats = m.stock.stats as Record<string, number>;
  const t = m.stock.targets as { low: number; median: number; high: number };
  const a = m.stock.analysts as { buy: number; hold: number; sell: number; consensus: string };
  const w = pp.scenario_weights;
  const mc = simulate({
    price: h.price, drift: pp.cost_of_equity, dividendYield: (pp.dividend_per_share ?? 0) / h.price, vol: pp.volatility as number,
    fairValue: h.base, seed: seedFrom(`${c.ticker}|${asOf}`),
  });
  const out = m.price_projection.output as { label: string; section?: boolean; [k: string]: unknown }[];
  const firstHorizon = out.findIndex((r) => r.section);
  const horizonLabel = String(out[firstHorizon]?.label ?? "").replace("Horizon ", "");
  const outRow = (label: string) => out.slice(firstHorizon + 1).find((r) => !r.section && r.label === label);
  const rev = reverseDcf(m, h.price);
  const probDcf = w.Bear * h.bear + w.Base * h.base + w.Bull * h.bull;
  const weights = `${Math.round(w.Bear * 100)}/${Math.round(w.Base * 100)}/${Math.round(w.Bull * 100)}`;
  const forecast: ForecastRow[] = [
    { label: "DCF value: bear", value: h.bear, kind: "model", note: "Perpetuity growth, bear case", unit: "money" },
    { label: "DCF value: base", value: h.base, kind: "model", note: "Perpetuity growth, base case", unit: "money" },
    { label: "DCF value: bull", value: h.bull, kind: "model", note: "Perpetuity growth, bull case", unit: "money" },
    { label: "Probability-weighted DCF", value: probDcf, kind: "computed", note: `Model scenario weights ${weights} × the three DCF values`, unit: "money" },
    { label: `Peer multiple × EPS (${horizonLabel})`, value: (outRow("Earnings × multiple")?.["Prob-weighted"] as number) ?? null, kind: "model", note: "Price_Projection, method 1, probability-weighted", unit: "money" },
    { label: `DCF roll-forward (${horizonLabel})`, value: (outRow("DCF roll-forward")?.["Prob-weighted"] as number) ?? null, kind: "model", note: "Price_Projection, method 2", unit: "money" },
    { label: "1-year target", value: h.target, kind: "model", note: h.targetNote, unit: "money" },
    { label: "Growth priced in (reverse DCF)", value: rev.impliedGrowth, kind: "computed", note: rev.impliedGrowth == null ? "Starting cash flow is negative; see Research page" : `Constant cash-flow growth that justifies today's price (model base: ${rev.modelGrowth == null ? "n/a" : (rev.modelGrowth * 100).toFixed(1) + "%"})`, unit: "pct" },
    { label: "Monte Carlo median, 12 months", value: mc.pct[50][11], kind: "computed", note: "10,000 paths, model volatility and cost of equity", unit: "money" },
    { label: "P(above base fair value in 12m)", value: mc.pAboveFairValue12m, kind: "computed", note: "Share of simulated paths above the base DCF value at month 12", unit: "pct" },
    { label: "Street target: low", value: t.low, kind: "model", note: "Stock_Analysis (analyst targets)", unit: "money" },
    { label: "Street target: median", value: t.median, kind: "model", note: `${a.buy} buy · ${a.hold} hold · ${a.sell} sell`, unit: "money" },
    { label: "Street target: high", value: t.high, kind: "model", note: "Stock_Analysis (analyst targets)", unit: "money" },
  ];
  const catalysts = ((m.stock.catalysts ?? []) as { event: string; date: string }[]).filter((x) => x.date)
    .map((x) => ({ ticker: c.ticker, event: x.event, date: x.date, earnings: /results|earnings/i.test(x.event) }));
  const yearStart = `${asOf.slice(0, 4)}-01-01`;
  const firstOfYear = bars.find((b) => b.date >= yearStart);
  return {
    ticker: c.ticker, name: c.name, kind: "public", status: cov.status, themes: cov.themes ?? [],
    exchange: String(m.profile.exchange ?? ""), currency: String(m.profile.currency ?? "US$"), asOf,
    price: h.price, priceDate: h.priceDate ?? asOf, bars,
    change1d: bars.length > 1 ? pctChange(bars.at(-2)!.close, bars.at(-1)!.close) : null,
    change1m: changeOver(bars, 30), changeYtd: pctChange(firstOfYear?.close, bars.at(-1)?.close),
    fair: { bear: h.bear, base: h.base, bull: h.bull, low: h.rangeLow, high: h.rangeHigh },
    upside: h.upside, rating: h.rating, target: h.target,
    hi52: stats["52-week high (close)"], lo52: stats["52-week low (close)"],
    street: { ...t, ...a },
    mc, forecast, catalysts,
  };
}

export function terminalData() {
  const cov = loadCoverage().companies;
  const publics: TerminalCompany[] = [], privates: PrivateSummary[] = [];
  for (const e of cov) {
    const c = loadCompany(e.ticker);
    if (!c) continue;
    if (isPublic(c)) publics.push(buildPublic(c, e));
    else if (isPrivate(c)) {
      const m = c.model, eq = row(m.valuation, "Concluded equity value");
      privates.push({ ticker: e.ticker, name: e.name, kind: "private", status: e.status, themes: e.themes ?? [], asOf: c.as_of ?? "",
        currency: String(m.profile.currency), units: String(m.profile.units),
        equity: { low: eq.Low as number, mid: eq.Mid as number, high: eq.High as number } });
    }
  }
  return { publics, privates, coverage: cov };
}

export const catalystsOf = (cs: TerminalCompany[]) => cs.flatMap((c) => c.catalysts).sort((a, b) => a.date.localeCompare(b.date));

const readJson = <T,>(p: string, fallback: T): T => (existsSync(join(ROOT, p)) ? JSON.parse(readFileSync(join(ROOT, p), "utf8")) : fallback);
export type MacroSeries = { key: string; label: string; unit: "index" | "fx" | "pct"; value: number | null; date?: string; change?: number;
  history?: [string, number][]; source: { publisher: string; url: string }; stale: boolean; note?: string };
export const macro = () => readJson<{ updated?: string; series: MacroSeries[] }>("data/terminal/macro.json", { series: [] });
export const geo = () => readJson<Geo>("data/terminal/geo.json", { sources: {}, hq: [], revenue_by_region: [], supply_chain: [], not_plotted: [] } as unknown as Geo);
export type Geo = {
  as_of: string; sources: Record<string, { title: string; url: string; filed: string }>;
  hq: { ticker: string; label: string; lat: number; lng: number; source: string }[];
  not_plotted: { ticker: string; reason: string }[];
  revenue_by_region: { ticker: string; period?: string; unit?: string; basis?: string; source?: string; status?: string; note?: string; total?: number;
    regions?: { name: string; value: number; lat: number | null; lng: number | null }[] }[];
  supply_chain: { from: string; to: string; role: string; lat: number; lng: number; place: string; source: string }[];
};

/** Approved weekly market notes only (drafts with approved: false never appear). */
export function weeklyNotes() {
  const dir = join(ROOT, "content/notes");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".md")).sort().reverse().map((f) => {
    const fm = readFileSync(join(dir, f), "utf8").split("---")[1] ?? "";
    const get = (k: string) => (fm.match(new RegExp(`^${k}:\\s*(.*)$`, "m"))?.[1] ?? "").trim();
    return { slug: f.replace(/\.md$/, ""), title: get("title"), date: get("date"), summary: get("summary"), approved: get("approved") === "true" };
  }).filter((n) => n.approved);
}

export { PCTS, val };
