// Monte Carlo price cone: "model output", not a prediction.
// Same assumptions as the workbook's statistical method (Price_Projection, method 3): the share price follows a
// lognormal path with drift = cost of equity − dividend yield and volatility = the model's 12-month volatility.
// A seeded generator makes every run identical for the same inputs, so the numbers can be tested and never jump between builds.

/** mulberry32: small, fast, seedable pseudo-random generator returning numbers in [0, 1). */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turns any text (e.g. "NVDA|2026-12-10") into a 32-bit seed. */
export function seedFrom(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export type McInput = {
  price: number;        // starting price
  drift: number;        // annual expected return (cost of equity)
  dividendYield: number;
  vol: number;          // annual volatility
  months?: number;      // horizon, default 24
  paths?: number;       // default 10,000
  seed: number;
  fairValue?: number;   // for P(above fair value)
};
export const PCTS = [5, 25, 50, 75, 95] as const;
export type McResult = {
  months: number[];                                  // 1..N
  pct: Record<(typeof PCTS)[number], number[]>;      // price at each month for each percentile
  pAboveFairValue12m: number | null;
  paths: number; seed: number;
  inputs: Omit<McInput, "seed">;
};

export function simulate(inp: McInput): McResult {
  const months = inp.months ?? 24, n = inp.paths ?? 10_000, dt = 1 / 12;
  const rnd = mulberry32(inp.seed);
  const step = (inp.drift - inp.dividendYield - (inp.vol * inp.vol) / 2) * dt, sd = inp.vol * Math.sqrt(dt);
  const logS = new Float64Array(n).fill(Math.log(inp.price));
  const byMonth: Float64Array[] = [];
  let spare: number | null = null;
  const normal = () => {        // Box–Muller, using both outputs
    if (spare !== null) { const s = spare; spare = null; return s; }
    let u = 0; while (u === 0) u = rnd();
    const v = rnd(), r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
  for (let m = 0; m < months; m++) {
    // Antithetic pairs: path i uses z, path i+1 uses −z. Halves the noise in the median at no cost.
    for (let i = 0; i < n; i += 2) { const z = normal(); logS[i] += step + sd * z; if (i + 1 < n) logS[i + 1] += step - sd * z; }
    byMonth.push(Float64Array.from(logS));
  }
  const pct = Object.fromEntries(PCTS.map((p) => [p, [] as number[]])) as McResult["pct"];
  for (const arr of byMonth) {
    arr.sort();
    for (const p of PCTS) pct[p].push(Math.exp(quantileSorted(arr, p / 100)));
  }
  let pAbove: number | null = null;
  if (inp.fairValue && months >= 12) {
    const lf = Math.log(inp.fairValue), a = byMonth[11];   // already sorted
    pAbove = 1 - lowerBound(a, lf) / n;
  }
  const { seed, ...rest } = inp;
  return { months: Array.from({ length: months }, (_, i) => i + 1), pct, pAboveFairValue12m: pAbove, paths: n, seed, inputs: rest };
}

/** Linear-interpolated quantile of a sorted array (same rule as Excel PERCENTILE.INC). */
export function quantileSorted(a: ArrayLike<number>, q: number) {
  const h = (a.length - 1) * q, lo = Math.floor(h), hi = Math.ceil(h);
  return a[lo] + (a[hi] - a[lo]) * (h - lo);
}
function lowerBound(a: Float64Array, x: number) {
  let lo = 0, hi = a.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (a[mid] < x) lo = mid + 1; else hi = mid; }
  return lo;
}

/** Closed-form lognormal median and P(S_t > K), used by the tests to check the simulation. */
export const analyticMedian = (i: McInput, years: number) => i.price * Math.exp((i.drift - i.dividendYield - i.vol ** 2 / 2) * years);
export function analyticProbAbove(i: McInput, years: number, k: number) {
  const d = (Math.log(i.price / k) + (i.drift - i.dividendYield - i.vol ** 2 / 2) * years) / (i.vol * Math.sqrt(years));
  return normCdf(d);
}
export function normCdf(x: number) {   // Abramowitz–Stegun 7.1.26, error < 1.5e-7
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
  return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}
