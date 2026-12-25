// Nightly fallback snapshot (run by .github/workflows/price-snapshot.yml, or by hand: node scripts/snapshot_prices.mjs <site-url>).
// Asks the deployed site's own /api/prices route (so the API key stays in Vercel) and saves each ticker's closes to
// data/prices/<ticker>.json, but only when they came from the live provider, never re-saving a fallback.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const site = (process.argv[2] || process.env.SITE_URL || "https://carter-alton-portfolio.vercel.app").replace(/\/$/, "");
const tickers = JSON.parse(readFileSync("data/coverage.json", "utf8")).companies
  .filter((c) => c.kind === "public" && c.status !== "idea").map((c) => c.ticker);
mkdirSync("data/prices", { recursive: true });

const res = await fetch(`${site}/api/prices/?tickers=${tickers.join(",")}&days=400`);
if (!res.ok) { console.error(`✗ ${site}/api/prices/: HTTP ${res.status}`); process.exit(1); }
const { series } = await res.json();
let saved = 0;
for (const s of series) {
  if (s.source !== "tiingo") { console.log(`- ${s.ticker}: source is ${s.source}, not saved`); continue; }
  writeFileSync(`data/prices/${s.ticker.toLowerCase()}.json`, JSON.stringify({ ticker: s.ticker, as_of: s.as_of, bars: s.bars }) + "\n");
  console.log(`✓ ${s.ticker}: ${s.bars.length} closes to ${s.as_of}`);
  saved++;
}
console.log(`${saved} snapshot(s) written.`);
