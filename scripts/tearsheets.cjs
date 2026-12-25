// npm run tearsheets [-- <site-url>]   (default http://localhost:3000; start the site first with `npm run build && npm start`)
// Saves each published company's one-page tear sheet as models/research/tearsheets/<TICKER>.pdf and records which
// model version it was made from in data/tearsheets.json. The site only offers a PDF whose version matches the
// current model, so a stale PDF is never served (the print page is always there).
// Uses the Playwright + Chromium that come pre-installed in Claude cloud sessions.
const { chromium } = require("playwright");
const fs = require("node:fs");
const base = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const cov = JSON.parse(fs.readFileSync("data/coverage.json", "utf8")).companies.filter((c) => c.status === "published");
fs.mkdirSync("models/research/tearsheets", { recursive: true });
(async () => {
  const br = await chromium.launch();
  const page = await br.newPage();
  await page.emulateMedia({ media: "print" });
  const manifest = {};
  for (const c of cov) {
    const t = c.ticker.toLowerCase();
    const json = JSON.parse(fs.readFileSync(`data/companies/${t}.json`, "utf8"));
    await page.goto(`${base}/research/${t}/tearsheet/`, { waitUntil: "networkidle" });
    const out = `models/research/tearsheets/${c.ticker}.pdf`;
    await page.pdf({ path: out, format: "Letter", printBackground: true, margin: { top: "0.5in", bottom: "0.5in", left: "0.5in", right: "0.5in" } });
    const pages = (fs.readFileSync(out).toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
    if (pages !== 1) throw new Error(`${c.ticker}: tear sheet is ${pages} pages, must be 1`);
    manifest[c.ticker] = { file: `${c.ticker}.pdf`, model_sha256: json.model_sha256 };
    console.log(`✓ ${out} (1 page)`);
  }
  fs.writeFileSync("data/tearsheets.json", JSON.stringify(manifest, null, 1) + "\n");
  await br.close();
})().catch((e) => { console.error("✗", e.message); process.exit(1); });
