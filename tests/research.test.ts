// The Research page's computed extras. The reverse DCF must use exactly the model's discounting:
// fed the model's own cash flows it has to give back the workbook's enterprise value.
import { describe, it, expect } from "vitest";
import { loadCoverage, loadCompany } from "../lib/coverage";
import { isPublic, dcfParts, evFromFlows, reverseDcf, impliedRevenueCagr, headline } from "../lib/research";

const pubs = loadCoverage().companies.map((c) => loadCompany(c.ticker)!).filter((c) => c && isPublic(c));

describe.each(pubs.map((c) => [c.ticker, c] as const))("%s", (_t, c) => {
  if (!isPublic(c)) return;
  it("re-done discounting reproduces the workbook's enterprise value", () => {
    const p = dcfParts(c.model);
    expect(evFromFlows(p, p.ufcf) / p.ev - 1).toBeCloseTo(0, 9);
  });
  it("reverse DCF re-prices to the market price", () => {
    const h = headline(c);
    const r = reverseDcf(c.model, h.price);
    const p = dcfParts(c.model);
    // scaled base-case cash flows re-price to the market price; at the base value the scale is exactly 1
    expect((evFromFlows(p, p.ufcf.map((f) => f * r.scale)) + p.bridgeAdj) / p.shares).toBeCloseTo(h.price, 6);
    expect(reverseDcf(c.model, h.base).scale).toBeCloseTo(1, 9);
    if (h.price < h.base) expect(r.scale).toBeLessThan(1);
    if (r.impliedGrowth == null) { expect(p.startUfcf).toBeLessThanOrEqual(0); return; }
    // re-pricing with the solved growth returns the price
    const flows = p.years.map((_, i) => p.startUfcf * (1 + r.impliedGrowth!) ** (i + 1));
    expect((evFromFlows(p, flows) + p.bridgeAdj) / p.shares).toBeCloseTo(h.price, 6);
    if (h.price < h.base) expect(r.impliedGrowth).toBeLessThan(r.modelGrowth!);
  });
  it("implied revenue CAGR sits between the scenarios that bracket the price", () => {
    const h = headline(c);
    const r = impliedRevenueCagr(c.model, h.price)!;
    expect(r.position).toContain("between the bear and base");
    expect(r.cagr).not.toBeNull();
  });
});
