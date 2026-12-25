// "A test fails the build if any Research number differs from the Excel model."
// 1. Re-export every covered workbook and compare with data/companies/<ticker>.json, number by number.
// 2. Independently, read headline cells by their fixed template addresses (a different code path from the exporter),
//    so a bug in the label-based exporter can't hide behind itself.
// 3. Prove the check bites: nudge one number and the comparison must catch it.
import { describe, it, expect } from "vitest";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { extract } from "../lib/extract";
import { Workbook } from "../lib/xlsx";
import { ROOT, loadCoverage, loadCompany } from "../lib/coverage";
import { diff, isFilled } from "../scripts/export_models";

const covered = loadCoverage().companies.filter((c) => isFilled(join(ROOT, c.file)));

describe.each(covered)("$ticker", (c) => {
  const file = join(ROOT, c.file);
  const json = loadCompany(c.ticker)!;
  const wb = new Workbook(file);

  it("JSON numbers equal the Excel model exactly", () => {
    expect(json?.model, "run npm run export-models").toBeTruthy();
    expect(diff(json.model, extract(file))).toEqual([]);
  });

  it("master check in the workbook is TRUE", () => {
    expect(json.model!.checks.master).toBe(true);
  });

  it("headline cells match by fixed address", () => {
    const m = json.model!;
    const S = wb.sheet("Summary");
    // Summary tiles sit in row 5, columns B E H K N, in both templates.
    ["B5", "E5", "H5", "K5", "N5"].forEach((ref, i) => expect(m.summary.tiles[i].value).toBe(S.get(ref)));
    const F = wb.sheet("Football_Field");
    m.football_field.forEach((row, i) => {
      expect(row.label).toBe(F.get(`B${5 + i}`));
      expect(row.Low).toBe(F.get(`C${5 + i}`));
      expect(row.High).toBe(F.get(`D${5 + i}`));
    });
    if (m.layout === "public") {
      const D = wb.sheet("DCF");
      const r = D.findRow("Value per share");
      expect(m.summary.tiles[0].value).toBe(D.get(`D${r}`)); // lead value = perpetuity DCF
      expect(m.stock.prices.at(-1)![1]).toBe(m.summary.tiles[1].value); // last close = price used
    }
  });

  it("as-of date and model file are recorded", () => {
    expect(json.as_of).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(json.model_file).toBe(c.file);
    expect(json.model_sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});

it("the comparison catches a changed number", () => {
  const c = covered[0];
  const json = loadCompany(c.ticker)!;
  const tampered = structuredClone(json.model!);
  (tampered.summary.tiles[0] as { value: number }).value += 0.01;
  expect(diff(tampered, extract(join(ROOT, c.file))).length).toBe(1);
});

it("tear-sheet PDFs were made from the current model versions (else run npm run tearsheets)", () => {
  const ts = JSON.parse(readFileSync(join(ROOT, "data/tearsheets.json"), "utf8")) as Record<string, { model_sha256: string }>;
  for (const c of covered.filter((x) => x.status === "published")) expect(ts[c.ticker]?.model_sha256, c.ticker).toBe(loadCompany(c.ticker)!.model_sha256);
});
