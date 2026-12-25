// Runs before `next dev` and `next build`. Copies into public/ (not committed; rebuilt every time):
//  - the legacy pages that Alton Capital keeps as they are: memos, notes, experience, about, resume, contact
//    (the old home, models and projects pages are replaced; projects held the FA demo, which must not move);
//  - their assets and downloads, EXCEPT the FA auto-filler demo (owner's rule: it stays out of this app);
//  - the valuation workbooks, as downloads.
// Also refreshes data/credit.json from the verified memo sources when Python is available.
import { cpSync, rmSync, mkdirSync, readdirSync, existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const KEEP = ["memos", "notes", "experience", "about", "resume", "contact", "assets"];
const EXCLUDE = new Set(["fa-demo-aecon-2025.xlsx"]);

for (const d of [...KEEP, "downloads"]) rmSync(join("public", d), { recursive: true, force: true });
mkdirSync("public/downloads/models", { recursive: true });
for (const d of KEEP) if (existsSync(join("site", d))) cpSync(join("site", d), join("public", d), { recursive: true });
rmSync("public/memos/index.html", { force: true }); // the memo list now lives on /credit/
for (const f of readdirSync("site/downloads")) if (!EXCLUDE.has(f)) cpSync(join("site/downloads", f), join("public/downloads", f));
for (const f of readdirSync("models/research")) if (f.endsWith(".xlsx")) cpSync(join("models/research", f), join("public/downloads/models", f));
// tear-sheet PDFs, only when made from the current model version (see scripts/tearsheets.cjs)
mkdirSync("public/downloads/tearsheets", { recursive: true });
const ts = existsSync("data/tearsheets.json") ? JSON.parse(readFileSync("data/tearsheets.json", "utf8")) : {};
for (const [t, m] of Object.entries(ts)) {
  const c = JSON.parse(readFileSync(`data/companies/${t.toLowerCase()}.json`, "utf8"));
  if (c.model_sha256 === m.model_sha256) cpSync(join("models/research/tearsheets", m.file), join("public/downloads/tearsheets", m.file));
  else console.log(`- ${t}: tear-sheet PDF is older than the model (run npm run tearsheets); the print page is linked instead`);
}
try { execFileSync("python3", ["scripts/export_credit.py"], { stdio: "inherit" }); } catch { console.log("python3 not available: using committed data/credit.json"); }
console.log("public/ prepared");
