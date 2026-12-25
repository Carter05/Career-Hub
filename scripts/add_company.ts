// npm run add-company TICKER [-- --private] [-- --name "Company name"]
// 1. Copies the right Excel template to models/research/<TICKER>_Valuation.xlsx
// 2. Adds the company to data/coverage.json (status "idea")
// 3. Creates data/companies/<ticker>.json (no numbers yet) and models/research/<TICKER>_CHECKLIST.md
import { copyFileSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Workbook } from "../lib/xlsx";
import { ROOT, loadCoverage, saveCoverage, saveCompany, companyPath, emptyNarrative } from "../lib/coverage";

const args = process.argv.slice(2);
const flag = (f: string) => args.includes(f);
const opt = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const ticker = (args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--name") || "").toUpperCase();
const kind = flag("--private") ? "private" : "public";
const name = opt("--name") || ticker;

function fail(msg: string): never { console.error(`✗ ${msg}`); process.exit(1); }
if (!/^[A-Z0-9][A-Z0-9.\-]{0,9}$/.test(ticker)) fail(`Give a ticker, e.g. npm run add-company MSFT  (private company: a short code, plus -- --private)`);
const cov = loadCoverage();
if (cov.companies.some((c) => c.ticker === ticker)) fail(`${ticker} is already covered (data/coverage.json)`);
if (existsSync(companyPath(ticker))) fail(`data/companies/${ticker.toLowerCase()}.json already exists`);

const template = join(ROOT, "models/research/templates", kind === "public" ? "Public_Company_Valuation_Template.xlsx" : "Private_Company_Valuation_Template.xlsx");
const file = `models/research/${ticker}_Valuation.xlsx`;
if (existsSync(join(ROOT, file))) fail(`${file} already exists`);
copyFileSync(template, join(ROOT, file));

cov.companies.push({ ticker, name, kind, status: "idea", file, themes: [] });
saveCoverage(cov);
saveCompany({ ticker, name, kind, as_of: null, model_file: file, model_sha256: null, exported_at: null, narrative: emptyNarrative(), model: null });

// The template's own Setup sheet lists the steps, so the checklist never drifts from the template.
const setup = new Workbook(template).sheet("Setup");
const steps: string[] = [];
for (let r = 1; r <= setup.maxRow; r++) { const t = String(setup.at("B", r) ?? "").trim(); if (/^\d+\./.test(t)) steps.push(t.replace(/^\d+\.\s*/, "")); }
const checklist = `# ${name} (${ticker}): what to fill in

Workbook: \`${file}\` (${kind} company template). Open it in Excel.

## In the workbook
${steps.map((s) => `- [ ] ${s}`).join("\n")}
- [ ] \`Checks\` sheet: every check TRUE (the master check shows on Cover and Summary)
- [ ] \`Sources\` sheet: every source has a title, publisher, URL and access date

## Words for the Research page (data/companies/${ticker.toLowerCase()}.json → "narrative")
- [ ] overview: 2–3 short paragraphs on what the business does and how it makes money (with sources)
- [ ] thesis: exactly 3 bullets
- [ ] change_my_mind: what evidence would make you change the view
- [ ] risks and catalysts beyond the workbook's own (optional)
No numbers in the narrative: every number on the page comes from the workbook.

## Publish
- [ ] \`npm run export-models\` (copies the workbook's numbers into the JSON)
- [ ] \`npm test\` (proves the page numbers equal the workbook)
- [ ] In data/coverage.json set "status" to "modelled", then "published" when the page is ready
- [ ] Commit and push
`;
writeFileSync(join(ROOT, `models/research/${ticker}_CHECKLIST.md`), checklist);
console.log(`✓ Added ${name} (${ticker}), ${kind} company.\n  ${file}\n  data/companies/${ticker.toLowerCase()}.json\n  models/research/${ticker}_CHECKLIST.md\n\n${checklist}`);
