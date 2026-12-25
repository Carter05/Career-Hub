// Adds one prediction per public company for each new model version to data/terminal/predictions.json.
// Run after `npm run export-models`:  npm run log-predictions
// Existing entries are never changed or removed (append-only), so the scorecard is an honest record.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, loadCoverage, loadCompany } from "../lib/coverage";
import { isPublic } from "../lib/research";
import { buildPublic } from "../lib/terminal";
import { maturity, type Prediction } from "../lib/predictions";

const file = join(ROOT, "data/terminal/predictions.json");
const log: { _about: string; predictions: Prediction[] } = existsSync(file)
  ? JSON.parse(readFileSync(file, "utf8"))
  : { _about: "Append-only log written by `npm run log-predictions`. Never edit past entries.", predictions: [] };

let added = 0;
for (const e of loadCoverage().companies) {
  const c = loadCompany(e.ticker);
  if (!c || !isPublic(c)) continue;
  if (log.predictions.some((p) => p.ticker === c.ticker && p.model_sha256 === c.model_sha256)) continue;
  const t = buildPublic(c, e);
  const asOf = c.as_of ?? "";
  const id = `${c.ticker}-${asOf}`;
  if (log.predictions.some((p) => p.id === id)) { console.log(`- ${id}: already logged for this date (model changed same day); skipped`); continue; }
  log.predictions.push({ id, ticker: c.ticker, made_on: asOf, price: t.price, fair_value: t.fair.base, target_12m: t.target,
    p_above_fv_12m: t.mc.pAboveFairValue12m, matures_on: maturity(asOf), model_sha256: c.model_sha256 ?? "" });
  console.log(`✓ ${id}: price ${t.price}, target ${t.target.toFixed(2)}, matures ${maturity(asOf)}`);
  added++;
}
writeFileSync(file, JSON.stringify(log, null, 1) + "\n");
console.log(`${added} prediction(s) added; ${log.predictions.length} in the log.`);
