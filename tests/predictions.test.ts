import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { score, maturity, isHit, closeOnOrAfter, type Prediction } from "@/lib/predictions";
import { loadCoverage, loadCompany } from "@/lib/coverage";
import { isPublic } from "@/lib/research";

const p = (o: Partial<Prediction>): Prediction => ({ id: "X", ticker: "X", made_on: "2025-01-02", price: 100, fair_value: 150, target_12m: 130,
  p_above_fv_12m: 0.3, matures_on: "2026-01-02", model_sha256: "s", ...o });
const bars = [{ date: "2026-01-02", close: 120 }, { date: "2026-01-05", close: 160 }];

describe("prediction scorecard", () => {
  it("maturity is 12 months later", () => expect(maturity("2026-12-10")).toBe("2027-12-10"));
  it("direction hit: target up and price up", () => {
    expect(isHit(p({}), 120)).toBe(true);
    expect(isHit(p({}), 90)).toBe(false);
    expect(isHit(p({ target_12m: 80 }), 90)).toBe(true);
  });
  it("uses the first close on or after maturity, within a week", () => {
    expect(closeOnOrAfter(bars, "2026-01-03")?.close).toBe(160);
    expect(closeOnOrAfter(bars, "2026-02-01")).toBeNull();
  });
  it("scores matured calls only and computes hit rate, error and calibration", () => {
    const s = score([p({ id: "a" }), p({ id: "b", target_12m: 80 }), p({ id: "c", matures_on: "2027-06-01" })], () => bars, "2026-03-01");
    expect(s.total).toBe(3);
    expect(s.open).toBe(1);
    expect(s.scored).toBe(2);
    expect(s.hitRate).toBe(0.5);                            // a: up & 120 > 100 hit; b: down but 120 > 100 miss
    expect(s.meanAbsError).toBeCloseTo((Math.abs(120 / 130 - 1) + Math.abs(120 / 80 - 1)) / 2, 12);
    expect(s.calibration[1]).toMatchObject({ n: 2, predicted: 0.3, observed: 0 }); // 120 < fair value 150
  });
  it("every current public model has a logged prediction (run npm run log-predictions)", () => {
    const log: { predictions: Prediction[] } = JSON.parse(readFileSync("data/terminal/predictions.json", "utf8"));
    for (const e of loadCoverage().companies) {
      const c = loadCompany(e.ticker);
      if (c && isPublic(c)) expect(log.predictions.some((x) => x.ticker === c.ticker && x.model_sha256 === c.model_sha256), c.ticker).toBe(true);
    }
  });
});
