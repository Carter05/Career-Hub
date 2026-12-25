// The list of covered companies (data/coverage.json) and the company JSON files (data/companies/<ticker>.json).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Model } from "./extract";

export const ROOT = process.cwd(); // npm scripts, tests, Next.js and Vercel all run from the repo root
export type Status = "idea" | "researching" | "modelled" | "published";
export type CoverageEntry = { ticker: string; name: string; kind: "public" | "private"; status: Status; file: string; drive_id?: string; themes?: string[]; credit_memo?: string };

/** Hand-written parts of a company page. Numbers never go here: they come from the model (see CLAUDE.md). */
export type Narrative = {
  overview: string[];          // business overview paragraphs
  thesis: string[];            // 3 bullets
  change_my_mind: string[];    // "what would change my mind"
  risks: string[];             // beyond the workbook's own
  catalysts: string[];
  notes?: string;
};
export type CompanyFile = {
  ticker: string; name: string; kind: "public" | "private";
  as_of: string | null;              // valuation date in the workbook
  model_file: string;                // path in this repo (also the download)
  model_sha256: string | null;       // fingerprint of the workbook the numbers came from
  exported_at: string | null;
  narrative: Narrative;
  model: Model | null;               // null until the workbook is filled in
};

export const coveragePath = join(ROOT, "data/coverage.json");
export const loadCoverage = (): { _about?: string; companies: CoverageEntry[] } => JSON.parse(readFileSync(coveragePath, "utf8"));
export const saveCoverage = (c: { companies: CoverageEntry[] }) => writeFileSync(coveragePath, JSON.stringify(c, null, 2) + "\n");
export const companyPath = (ticker: string) => join(ROOT, "data/companies", `${ticker.toLowerCase()}.json`);
export const emptyNarrative = (): Narrative => ({ overview: [], thesis: [], change_my_mind: [], risks: [], catalysts: [] });
export function loadCompany(ticker: string): CompanyFile | null {
  const p = companyPath(ticker);
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
}
export const saveCompany = (c: CompanyFile) => writeFileSync(companyPath(c.ticker), JSON.stringify(c, null, 1) + "\n");
