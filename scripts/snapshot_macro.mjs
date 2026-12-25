// Macro strip snapshot for the Terminal: free, keyless public sources only.
// Run nightly by .github/workflows/price-snapshot.yml (GitHub's runners can reach every source), or by hand:
//   node scripts/snapshot_macro.mjs
// Writes data/terminal/macro.json. A source that fails keeps its last saved value (marked stale) instead of vanishing.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const OUT = "data/terminal/macro.json";
const UA = { "User-Agent": "alton-capital-macro-snapshot" };
const HIST = 90; // observations kept per series for the sparkline

const valet = (id) => ({
  url: `https://www.bankofcanada.ca/valet/observations/${id}/json?recent=${HIST}`,
  page: `https://www.bankofcanada.ca/valet/observations/${id}`,
  publisher: "Bank of Canada",
  parse: (txt) => JSON.parse(txt).observations.map((o) => [o.d, Number(o[id]?.v)]).filter(([, v]) => Number.isFinite(v)),
});
const fred = (id) => ({
  url: `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`,
  page: `https://fred.stlouisfed.org/series/${id}`,
  publisher: "FRED, Federal Reserve Bank of St. Louis",
  parse: (txt) => txt.trim().split("\n").slice(1).map((l) => l.split(",")).map(([d, v]) => [d, Number(v)]).filter(([, v]) => Number.isFinite(v)).slice(-HIST),
});
const stooq = (sym) => ({
  url: `https://stooq.com/q/d/l/?s=${encodeURIComponent(sym)}&i=d`,
  page: `https://stooq.com/q/?s=${encodeURIComponent(sym)}`,
  publisher: "Stooq",
  parse: (txt) => txt.trim().split("\n").slice(1).map((l) => l.split(",")).map((c) => [c[0], Number(c[4])]).filter(([, v]) => Number.isFinite(v)).slice(-HIST),
});

const SERIES = [
  { key: "spx", label: "S&P 500", unit: "index", ...fred("SP500") },
  { key: "tsx", label: "S&P/TSX", unit: "index", ...stooq("^tsx") },
  { key: "cadusd", label: "CAD/USD", unit: "fx", ...valet("FXCADUSD") },
  { key: "us10y", label: "US 10-yr", unit: "pct", ...fred("DGS10") },
  { key: "ca10y", label: "Canada 10-yr", unit: "pct", ...valet("BD.CDN.10YR.DQ.YLD") },
  { key: "boc", label: "BoC rate", unit: "pct", ...valet("V39079") },
];

const old = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : { series: [] };
const series = [];
for (const s of SERIES) {
  const prev = old.series.find((o) => o.key === s.key);
  try {
    const res = await fetch(s.url, { headers: UA, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const hist = s.parse(await res.text()).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    if (hist.length < 2) throw new Error("no data");
    const [date, value] = hist.at(-1), [, before] = hist.at(-2);
    series.push({ key: s.key, label: s.label, unit: s.unit, value, date, change: value - before, history: hist, source: { publisher: s.publisher, url: s.page }, stale: false });
    console.log(`✓ ${s.label}: ${value} (${date})`);
  } catch (e) {
    if (prev && prev.value != null) { series.push({ ...prev, stale: true }); console.log(`~ ${s.label}: ${e.message}; kept ${prev.date}`); }
    else { series.push({ key: s.key, label: s.label, unit: s.unit, value: null, source: { publisher: s.publisher, url: s.page }, stale: true, note: "Not available yet" }); console.log(`✗ ${s.label}: ${e.message}`); }
  }
}
writeFileSync(OUT, JSON.stringify({ _about: "Written by scripts/snapshot_macro.mjs. Do not edit by hand.", updated: new Date().toISOString().slice(0, 10), series }, null, 1) + "\n");
