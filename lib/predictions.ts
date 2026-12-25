// Prediction log and scorecard. Entries are written once per model version by `npm run log-predictions`
// (data/terminal/predictions.json) and never edited afterwards, so the record cannot be quietly improved later.
import type { Bar } from "./prices";

export type Prediction = {
  id: string;                 // TICKER-YYYY-MM-DD
  ticker: string;
  made_on: string;            // model valuation date
  price: number;              // price on that date
  fair_value: number;         // base DCF value
  target_12m: number;         // model's 1-year target
  p_above_fv_12m: number | null; // Monte Carlo probability (computed)
  matures_on: string;         // made_on + 12 months
  model_sha256: string;
};
export type Outcome = Prediction & { actual: number; actual_date: string; hit: boolean; error: number; above_fv: boolean };

const addMonths = (iso: string, n: number) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
export const maturity = (madeOn: string) => addMonths(madeOn, 12);

/** First close on or after the date (markets are shut on weekends and holidays), within 7 days. */
export function closeOnOrAfter(bars: Bar[], date: string): Bar | null {
  const b = bars.find((x) => x.date >= date);
  return b && Date.parse(b.date) - Date.parse(date) <= 7 * 864e5 ? b : null;
}

/** A "hit" means the call got the direction right: the target said up (or down) and the price went that way. */
export function isHit(p: Prediction, actual: number) {
  const calledUp = p.target_12m > p.price;
  return calledUp ? actual > p.price : actual < p.price;
}

export function score(preds: Prediction[], barsFor: (ticker: string) => Bar[], today: string) {
  const outcomes: Outcome[] = [];
  for (const p of preds) {
    if (p.matures_on > today) continue;
    const b = closeOnOrAfter(barsFor(p.ticker), p.matures_on);
    if (!b) continue;
    outcomes.push({ ...p, actual: b.close, actual_date: b.date, hit: isHit(p, b.close), error: b.close / p.target_12m - 1, above_fv: b.close > p.fair_value });
  }
  const n = outcomes.length;
  const buckets = [0, 0.2, 0.4, 0.6, 0.8].map((lo) => {
    const inB = outcomes.filter((o) => o.p_above_fv_12m != null && o.p_above_fv_12m >= lo && (o.p_above_fv_12m < lo + 0.2 || (lo === 0.8 && o.p_above_fv_12m <= 1)));
    return { range: [lo, lo + 0.2] as [number, number], n: inB.length,
      predicted: inB.length ? inB.reduce((s, o) => s + o.p_above_fv_12m!, 0) / inB.length : null,
      observed: inB.length ? inB.filter((o) => o.above_fv).length / inB.length : null };
  });
  return {
    total: preds.length,
    open: preds.filter((p) => p.matures_on > today).length,
    scored: n,
    hitRate: n ? outcomes.filter((o) => o.hit).length / n : null,
    meanAbsError: n ? outcomes.reduce((s, o) => s + Math.abs(o.error), 0) / n : null,
    meanError: n ? outcomes.reduce((s, o) => s + o.error, 0) / n : null,
    calibration: buckets,
    nextMaturity: preds.filter((p) => p.matures_on > today).map((p) => p.matures_on).sort()[0] ?? null,
    outcomes,
  };
}
