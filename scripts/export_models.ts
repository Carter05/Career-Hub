// npm run export-models          → reads every covered Excel model and writes data/companies/<ticker>.json (the `model` part).
// npm run export-models -- --check → changes nothing; fails (exit 1) if any JSON number differs from its Excel model,
//                                    or a model's master check is FALSE. `npm run build` runs this first, so a stale or
//                                    hand-edited number stops the deploy.
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { extract } from "../lib/extract";
import { Workbook } from "../lib/xlsx";
import { ROOT, loadCoverage, loadCompany, saveCompany, emptyNarrative, type CompanyFile } from "../lib/coverage";

const check = process.argv.includes("--check");
const sha = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");

/** Every difference between two exported models, as "path: json → excel". Numbers must match to 1e-9 (relative). */
export function diff(a: unknown, b: unknown, path = "model", out: string[] = []): string[] {
  if (typeof a === "number" && typeof b === "number") {
    if (Math.abs(a - b) > 1e-9 * Math.max(1, Math.abs(b))) out.push(`${path}: ${a} → ${b}`);
  } else if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) out.push(`${path}: ${a.length} rows → ${b.length} rows`);
    a.forEach((x, i) => i < b.length && diff(x, b[i], `${path}[${i}]`, out));
  } else if (a && b && typeof a === "object" && typeof b === "object") {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) diff((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`, out);
  } else if (a !== b) out.push(`${path}: ${JSON.stringify(a)} → ${JSON.stringify(b)}`);
  return out;
}

/** A copied template with no company name yet is "not filled in": it is skipped, not exported. */
export const isFilled = (file: string) => {
  const s = new Workbook(file).sheet("Inputs");
  return String(s.at("E", s.findRow("Company")) ?? "").trim() !== "";
};

function main() {
  const problems: string[] = [];
  let n = 0;
  for (const c of loadCoverage().companies) {
    const file = join(ROOT, c.file);
    if (!existsSync(file)) { problems.push(`${c.ticker}: workbook ${c.file} is missing`); continue; }
    const existing = loadCompany(c.ticker);
    if (!isFilled(file)) {
      if (existing?.model) problems.push(`${c.ticker}: JSON has numbers but the workbook is blank`);
      console.log(`- ${c.ticker}: workbook not filled in yet (skipped)`);
      continue;
    }
    const model = extract(file);
    if (!model.checks.master) problems.push(`${c.ticker}: the workbook's master check is FALSE (see its Checks sheet)`);
    if (check) {
      if (!existing?.model) { problems.push(`${c.ticker}: no exported numbers yet (run npm run export-models)`); continue; }
      const d = diff(existing.model, model);
      if (d.length) problems.push(`${c.ticker}: ${d.length} number(s) differ from ${c.file}:\n    ${d.slice(0, 8).join("\n    ")}${d.length > 8 ? "\n    …" : ""}`);
      if (existing.model_sha256 !== sha(file)) problems.push(`${c.ticker}: ${c.file} changed since the last export (run npm run export-models)`);
      n++;
      continue;
    }
    const out: CompanyFile = {
      ticker: c.ticker, name: c.name, kind: c.kind,
      as_of: model.profile.valuation_date, model_file: c.file, model_sha256: sha(file), exported_at: new Date().toISOString(),
      narrative: existing?.narrative ?? emptyNarrative(),
      model,
    };
    saveCompany(out);
    console.log(`✓ ${c.ticker}: exported (${model.layout}, as of ${model.profile.valuation_date}, master check ${model.checks.master ? "TRUE" : "FALSE"})`);
    n++;
  }
  if (problems.length) { console.error(`\n✗ ${problems.length} problem(s):\n  ${problems.join("\n  ")}`); process.exit(1); }
  console.log(check ? `\n✓ Research numbers match Excel for ${n} compan${n === 1 ? "y" : "ies"}.` : `\nDone: ${n} exported.`);
}

if (process.argv[1]?.endsWith("export_models.ts")) main();
