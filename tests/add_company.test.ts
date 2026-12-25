// End to end: run `npm run add-company` in a scratch copy of the repo's data and templates, then prove that the
// export and the parity check treat the new, still-blank company correctly (skipped, not failing the build).
import { it, expect } from "vitest";
import { mkdtempSync, mkdirSync, cpSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const repo = process.cwd();
const tsx = join(repo, "node_modules/.bin/tsx");
const run = (cwd: string, script: string, ...a: string[]) => execFileSync(tsx, [join(repo, "scripts", script), ...a], { cwd, encoding: "utf8" });

it("add-company creates the workbook, JSON, checklist and coverage entry; export skips it until filled", () => {
  const dir = mkdtempSync(join(tmpdir(), "alton-"));
  mkdirSync(join(dir, "data"), { recursive: true });
  cpSync(join(repo, "data/coverage.json"), join(dir, "data/coverage.json"));
  cpSync(join(repo, "data/companies"), join(dir, "data/companies"), { recursive: true });
  cpSync(join(repo, "models/research"), join(dir, "models/research"), { recursive: true });

  const out = run(dir, "add_company.ts", "MSFT", "--name", "Microsoft Corporation");
  expect(out).toContain("Added Microsoft Corporation (MSFT)");
  expect(existsSync(join(dir, "models/research/MSFT_Valuation.xlsx"))).toBe(true);
  expect(existsSync(join(dir, "models/research/MSFT_CHECKLIST.md"))).toBe(true);
  const json = JSON.parse(readFileSync(join(dir, "data/companies/msft.json"), "utf8"));
  expect(json).toMatchObject({ ticker: "MSFT", kind: "public", model: null, as_of: null });
  const cov = JSON.parse(readFileSync(join(dir, "data/coverage.json"), "utf8"));
  expect(cov.companies.at(-1)).toMatchObject({ ticker: "MSFT", status: "idea" });
  expect(readFileSync(join(dir, "models/research/MSFT_CHECKLIST.md"), "utf8")).toContain("Fill blue cells on Inputs");

  // private company variant
  expect(run(dir, "add_company.ts", "ACME", "--private", "--name", "Acme Marine")).toContain("private company");

  // duplicates are refused
  expect(() => run(dir, "add_company.ts", "MSFT")).toThrow();

  // blank workbooks are skipped by the export and don't fail the build check
  expect(run(dir, "export_models.ts")).toContain("MSFT: workbook not filled in yet");
  expect(run(dir, "export_models.ts", "--check")).toContain("match Excel for 4 companies");
}, 60_000);
