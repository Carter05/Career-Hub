import { describe, it, expect } from "vitest";
import { simulate, seedFrom, analyticMedian, analyticProbAbove, mulberry32 } from "@/lib/montecarlo";

const base = { price: 125.57, drift: 0.1169, dividendYield: 0.04 / 125.57, vol: 0.5183, fairValue: 187.5 };

describe("Monte Carlo cone", () => {
  it("is reproducible: same seed, same numbers", () => {
    const a = simulate({ ...base, seed: seedFrom("NVDA|2026-12-10") });
    const b = simulate({ ...base, seed: seedFrom("NVDA|2026-12-10") });
    expect(a.pct).toEqual(b.pct);
    expect(a.pAboveFairValue12m).toBe(b.pAboveFairValue12m);
  });
  it("changes with a different seed", () => {
    const a = simulate({ ...base, seed: 1 }), b = simulate({ ...base, seed: 2 });
    expect(a.pct[95][11]).not.toBe(b.pct[95][11]); // medians match by design (antithetic pairs)
  });
  it("uses 10,000 paths and 24 months by default, with ordered percentiles", () => {
    const r = simulate({ ...base, seed: 7 });
    expect(r.paths).toBe(10_000);
    expect(r.months).toHaveLength(24);
    for (let m = 0; m < 24; m++) expect(r.pct[5][m] < r.pct[25][m] && r.pct[25][m] < r.pct[50][m] && r.pct[50][m] < r.pct[75][m] && r.pct[75][m] < r.pct[95][m]).toBe(true);
  });
  it("matches the closed-form lognormal answer (median within 1.5%, probability within 1.5 points)", () => {
    const i = { ...base, seed: seedFrom("check") };
    const r = simulate(i);
    for (const m of [6, 12, 24]) expect(Math.abs(r.pct[50][m - 1] / analyticMedian(i, m / 12) - 1)).toBeLessThan(0.015);
    expect(Math.abs(r.pAboveFairValue12m! - analyticProbAbove(i, 1, base.fairValue))).toBeLessThan(0.015);
  });
  it("generator stays in [0, 1)", () => {
    const r = mulberry32(42);
    for (let k = 0; k < 1e5; k++) { const x = r(); expect(x >= 0 && x < 1).toBe(true); }
  });
});
