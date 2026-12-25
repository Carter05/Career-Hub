import type { Metadata } from "next";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "@/lib/coverage";
import { terminalData } from "@/lib/terminal";
import { score, type Prediction } from "@/lib/predictions";
import { money, pct, longDate } from "@/lib/format";
import { Panel, Tag } from "../components/bits";
import { Countdown } from "../components/Countdown";

export const metadata: Metadata = { title: "Scorecard" };

export default function ScorecardPage() {
  const file = join(ROOT, "data/terminal/predictions.json");
  const preds: Prediction[] = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).predictions : [];
  const { publics } = terminalData();
  const bars = (t: string) => publics.find((c) => c.ticker === t)?.bars ?? [];
  const latest = publics.map((c) => c.priceDate).sort().at(-1) ?? "";
  const s = score(preds, bars, latest);
  const cur = (t: string) => publics.find((c) => c.ticker === t)?.currency ?? "US$";
  const tile = (label: string, value: string, sub: string) => (
    <div className="rounded-lg border p-4" style={{ borderColor: "var(--t-line)", background: "#08101F" }}>
      <div className="mono text-[10.5px] uppercase tracking-[.12em] dim">{label}</div><div className="mono mt-1 text-[24px]">{value}</div><div className="text-[11.5px] muted">{sub}</div>
    </div>
  );
  return (
    <div className="grid gap-4">
      <Panel title="Scorecard" right={<span className="dim text-[11.5px]">Graded against the latest close in the data ({longDate(latest)})</span>}>
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {tile("Calls logged", String(s.total), `${s.open} still open`)}
          {tile("Hit rate", s.hitRate == null ? "–" : pct(s.hitRate, 0), "Direction right after 12 months")}
          {tile("Average error", s.meanAbsError == null ? "–" : pct(s.meanAbsError, 1), "Actual vs 1-year target, absolute")}
          {tile("First result", s.nextMaturity ? longDate(s.nextMaturity) : "–", s.scored ? `${s.scored} graded` : "Nothing has matured yet")}
        </div>
        {!s.scored && s.nextMaturity && (
          <p className="px-4 pb-4 text-[13px] muted">The first calls mature in <Countdown date={s.nextMaturity} compact />. Until then the scorecard is empty on purpose: there is nothing honest to grade yet.</p>
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="Prediction log (append-only)">
          <div className="overflow-x-auto">
            <table className="tt min-w-[680px]"><thead><tr><th>Call</th><th>Price</th><th>Base DCF</th><th>1-yr target</th><th>P(&gt; FV)</th><th>Matures</th><th>Result</th></tr></thead>
              <tbody>{preds.map((p) => {
                const o = s.outcomes.find((x) => x.id === p.id);
                return (
                  <tr key={p.id}>
                    <td><b>{p.ticker}</b> <span className="dim">{p.made_on}</span></td>
                    <td>{money(p.price, cur(p.ticker))}</td><td>{money(p.fair_value, cur(p.ticker))}</td><td>{money(p.target_12m, cur(p.ticker))}</td>
                    <td>{p.p_above_fv_12m == null ? "–" : pct(p.p_above_fv_12m, 0)}</td><td>{p.matures_on}</td>
                    <td>{o ? <span className={o.hit ? "up" : "down"}>{o.hit ? "hit" : "miss"} · {money(o.actual, cur(p.ticker))}</span> : <span className="dim">open</span>}</td>
                  </tr>);
              })}</tbody>
            </table>
          </div>
          <p className="px-4 py-3 text-[11.5px] dim">Written by <span className="mono">npm run log-predictions</span> once per model version and never edited. Target and fair value <Tag kind="model" />, probability <Tag kind="computed" /> (Monte Carlo).</p>
        </Panel>
        <Panel title="Calibration">
          <table className="tt"><thead><tr><th>Stated P(&gt; FV)</th><th>Calls</th><th>Average stated</th><th>Actually above</th></tr></thead>
            <tbody>{s.calibration.map((b) => (
              <tr key={b.range[0]}><td>{pct(b.range[0], 0)}–{pct(b.range[1], 0)}</td><td>{b.n}</td><td>{b.predicted == null ? "–" : pct(b.predicted, 0)}</td><td>{b.observed == null ? "–" : pct(b.observed, 0)}</td></tr>
            ))}</tbody>
          </table>
          <p className="px-4 py-3 text-[12px] muted">Well calibrated means the last two columns match: of the calls given a 20–40% chance of ending above fair value, about 30% should. It needs many graded calls to mean anything.</p>
        </Panel>
      </div>
    </div>
  );
}
