// Daily closing prices, server-side only. Order of preference:
//   1. the live provider (Tiingo), asked at most once a day per ticker (cached by Next.js / the Vercel CDN);
//   2. the nightly snapshot committed by .github/workflows/price-snapshot.yml (data/prices/<ticker>.json);
//   3. the daily closes saved inside the company's Excel model (dated: the model's valuation date).
// The API key is read from the TIINGO_API_KEY environment variable (set in Vercel), never sent to the browser.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, loadCompany } from "./coverage";

export type Bar = { date: string; close: number };
export type PriceSource = "tiingo" | "snapshot" | "model";
export type PriceSeries = { ticker: string; source: PriceSource; as_of: string; bars: Bar[]; note?: string };

export interface Provider {
  name: PriceSource;
  available(): boolean;
  daily(ticker: string, start: string): Promise<Bar[]>;
}

const DAY = 86_400;

export const tiingo: Provider = {
  name: "tiingo",
  available: () => !!process.env.TIINGO_API_KEY,
  async daily(ticker, start) {
    const url = `https://api.tiingo.com/tiingo/daily/${encodeURIComponent(ticker.toLowerCase())}/prices?startDate=${start}&resampleFreq=daily`;
    const res = await fetch(url, {
      headers: { Authorization: `Token ${process.env.TIINGO_API_KEY}`, "Content-Type": "application/json" },
      next: { revalidate: DAY }, // Next.js data cache: one provider call per ticker per day
    } as RequestInit);
    if (!res.ok) throw new Error(`Tiingo ${ticker}: HTTP ${res.status}`);
    const rows = (await res.json()) as { date: string; close: number }[];
    if (!Array.isArray(rows) || !rows.length) throw new Error(`Tiingo ${ticker}: no data`);
    return rows.map((r) => ({ date: r.date.slice(0, 10), close: r.close }));
  },
};

export function snapshot(ticker: string): PriceSeries | null {
  const p = join(ROOT, "data/prices", `${ticker.toLowerCase()}.json`);
  return existsSync(p) ? { ...(JSON.parse(readFileSync(p, "utf8")) as PriceSeries), source: "snapshot" } : null;
}

export function fromModel(ticker: string): PriceSeries | null {
  const c = loadCompany(ticker);
  if (!c?.model || c.model.layout !== "public" || !c.model.stock.prices.length) return null;
  const bars = c.model.stock.prices.map(([date, close]) => ({ date, close }));
  return { ticker, source: "model", as_of: bars.at(-1)!.date, bars, note: `Closes saved in ${c.model_file} (valuation date ${c.as_of}).` };
}

const isoDaysAgo = (days: number, now = new Date()) => new Date(now.getTime() - days * DAY * 1000).toISOString().slice(0, 10);

export async function getPrices(ticker: string, days = 400, provider: Provider = tiingo): Promise<PriceSeries | null> {
  if (provider.available()) {
    try {
      const bars = await provider.daily(ticker, isoDaysAgo(days));
      return { ticker, source: provider.name, as_of: bars.at(-1)!.date, bars };
    } catch (e) {
      console.warn(`[prices] ${(e as Error).message}; using fallback`);
    }
  }
  const fallback = snapshot(ticker) ?? fromModel(ticker);
  if (!fallback?.bars?.length) return fallback && null;
  // keep only the requested window, counted back from the series' own last date
  const from = isoDaysAgo(days, new Date(fallback.as_of + "T00:00:00Z"));
  return { ...fallback, bars: fallback.bars.filter((b) => b.date >= from) };
}
