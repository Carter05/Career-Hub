import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { terminalData } from "@/lib/terminal";
import { money, pct, longDate } from "@/lib/format";
import { Panel, Gauge, Chg, Tag, SC } from "../components/bits";
import { MainChart } from "../components/MainChart";
import { Countdown } from "../components/Countdown";

export const dynamicParams = false;
export function generateStaticParams() {
  const { publics, privates } = terminalData();
  return [...publics, ...privates].map((c) => ({ ticker: c.ticker.toLowerCase() }));
}
export async function generateMetadata({ params }: { params: Promise<{ ticker: string }> }): Promise<Metadata> {
  return { title: (await params).ticker.toUpperCase() };
}

export default async function CompanyTerminal({ params }: { params: Promise<{ ticker: string }> }) {
  const t = (await params).ticker.toUpperCase();
  const { publics, privates } = terminalData();
  const c = publics.find((x) => x.ticker === t);
  const priv = privates.find((x) => x.ticker === t);
  if (!c && !priv) notFound();

  if (priv) {
    const k = (v: number) => `${priv.currency}${Math.round(v).toLocaleString("en-US")}k`;
    return (
      <div className="grid gap-4">
        <Head ticker={priv.ticker} name={priv.name} sub={`Private company · valuation as of ${longDate(priv.asOf)}`} />
        <Panel title="Equity value (no market price, so no chart)" right={<Tag kind="model" />}>
          <div className="grid gap-4 p-5 sm:grid-cols-3">
            {[["Low", priv.equity.low], ["Mid (concluded)", priv.equity.mid], ["High", priv.equity.high]].map(([l, v]) => (
              <div key={l as string}><div className="mono text-[11px] uppercase tracking-[.12em] dim">{l}</div><div className="mono mt-1 text-[26px]">{k(v as number)}</div></div>
            ))}
          </div>
          <p className="px-5 pb-5 text-[13px] muted">Built from public information only: revenue triangulated four ways, then trading comps, precedents and an SDE multiple, discounted for size and illiquidity (DLOM).
            <a href={`/research/${priv.ticker.toLowerCase()}/`} className="ml-1" style={{ color: "var(--t-cyan)" }}>Full valuation →</a></p>
        </Panel>
      </div>
    );
  }

  const co = c!;
  const cone = { months: co.mc.months, p5: co.mc.pct[5], p25: co.mc.pct[25], p50: co.mc.pct[50], p75: co.mc.pct[75], p95: co.mc.pct[95] };
  const fmt = (r: (typeof co.forecast)[number]) => (r.value == null ? "–" : r.unit === "pct" ? pct(r.value, 1) : money(r.value, co.currency));
  return (
    <div className="grid gap-4">
      <Head ticker={co.ticker} name={co.name} sub={`${co.exchange} · model as of ${longDate(co.asOf)}`}>
        <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
          <Stat label="Last (model close)" value={money(co.price, co.currency)} sub={<Chg v={co.change1d} />} />
          <Stat label="Base DCF" value={money(co.fair.base, co.currency)} sub={<span className={co.upside >= 0 ? "up" : "down"}>{pct(co.upside, 1, true)}</span>} />
          <Stat label="1-year target" value={money(co.target, co.currency)} sub={<span className="muted">{co.rating}</span>} />
          <div><div className="mono text-[10.5px] uppercase tracking-[.12em] dim">Price vs bear · base · bull</div><Gauge price={co.price} {...co.fair} cur={co.currency} w={220} /></div>
        </div>
      </Head>

      <div className="grid items-start gap-4 xl:grid-cols-[1fr_400px]">
        <Panel title="Price and overlays" right={<span className="dim text-[11.5px]">{co.bars.length} closes to {longDate(co.priceDate)}</span>}>
          <MainChart ticker={co.ticker} currency={co.currency} bars={co.bars} fair={co.fair} street={co.street} hi52={co.hi52} lo52={co.lo52} cone={cone} />
        </Panel>

        <Panel title="Forecast panel" right={<span className="tag computed !text-[10px]">model output</span>}>
          <table className="tt">
            <tbody>
              {co.forecast.map((r) => (
                <tr key={r.label} title={r.note}>
                  <td className="!font-sans !text-[12.5px]"><div>{r.label}</div><div className="text-[11px] dim">{r.note}</div></td>
                  <td className="whitespace-nowrap align-top">{fmt(r)} <div className="mt-0.5"><Tag kind={r.kind} /></div></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-4 py-3 text-[11.5px] dim">Everything here is the output of the author&apos;s model and assumptions, not a prediction or advice. The scorecard tracks how these calls turn out.</p>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Monte Carlo percentiles" right={<Tag kind="computed" />}>
          <div className="overflow-x-auto">
            <table className="tt"><thead><tr><th>Months</th><th>5th</th><th>25th</th><th style={{ color: SC.base }}>Median</th><th>75th</th><th>95th</th></tr></thead>
              <tbody>{[1, 3, 6, 12, 18, 24].map((m) => (
                <tr key={m}><td>{m}</td>{([5, 25, 50, 75, 95] as const).map((q) => <td key={q}>{money(co.mc.pct[q][m - 1], co.currency)}</td>)}</tr>
              ))}</tbody>
            </table>
          </div>
          <p className="px-4 py-3 text-[11.5px] dim">{co.mc.paths.toLocaleString("en-US")} paths · seed {co.mc.seed} (fixed, so results repeat) · volatility {pct(co.mc.inputs.vol, 1)} · drift {pct(co.mc.inputs.drift, 1)} (cost of equity) less {pct(co.mc.inputs.dividendYield, 2)} dividend yield.</p>
        </Panel>
        <Panel title="Catalysts">
          <ul>{co.catalysts.map((k) => (
            <li key={k.event} className="flex items-center justify-between gap-3 border-b px-4 py-2.5" style={{ borderColor: "#142039" }}>
              <div><div>{k.event}</div><div className="mono text-[11px] dim">{longDate(k.date)}{k.earnings ? " · earnings" : ""}</div></div><Countdown date={k.date} />
            </li>))}
          </ul>
          <div className="flex gap-2 p-4"><a className="btn" href={`/research/${co.ticker.toLowerCase()}/`}>Research report</a><a className="btn" href={`/research/${co.ticker.toLowerCase()}/tearsheet/`}>Tear sheet</a></div>
        </Panel>
      </div>
    </div>
  );
}

function Head({ ticker, name, sub, children }: { ticker: string; name: string; sub: string; children?: React.ReactNode }) {
  return (
    <section className="panel glow fade-in flex flex-wrap items-end justify-between gap-4 p-5">
      <div><div className="mono text-[11px] uppercase tracking-[.16em]" style={{ color: "var(--t-cyan)" }}>{sub}</div>
        <h1 className="mt-1 text-[28px] font-semibold leading-tight"><span className="mono">{ticker}</span> <span className="muted font-normal">{name}</span></h1></div>
      {children}
    </section>
  );
}
function Stat({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) {
  return <div><div className="mono text-[10.5px] uppercase tracking-[.12em] dim">{label}</div><div className="mono text-[24px] leading-tight">{value}</div><div className="mono text-[12px]">{sub}</div></div>;
}
