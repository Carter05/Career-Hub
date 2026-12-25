import type { Metadata } from "next";
import { geo } from "@/lib/terminal";
import { num, longDate } from "@/lib/format";
import { Panel } from "../components/bits";
import { GlobeView } from "../components/GlobeView";

export const metadata: Metadata = { title: "Globe" };

export default function GlobePage() {
  const g = geo();
  const src = (k?: string) => (k && g.sources[k] ? <a href={g.sources[k].url} target="_blank" rel="noopener" style={{ color: "var(--t-cyan)" }}>{g.sources[k].title}</a> : <span className="dim">Not verified</span>);
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[1fr_420px]">
      <Panel title="Where the covered companies operate" right={<span className="dim text-[11.5px]">Drag to turn · scroll to zoom · hover for detail</span>}>
        <GlobeView geo={g} />
      </Panel>
      <div className="grid content-start gap-4">
        <Panel title="Revenue by region">
          {g.revenue_by_region.map((r) => (
            <div key={r.ticker} className="border-b px-4 py-3 text-[13px]" style={{ borderColor: "#142039" }}>
              <div className="mono font-semibold">{r.ticker} <span className="font-normal dim">{r.period}</span></div>
              {r.regions ? (
                <table className="tt mt-1"><tbody>
                  {r.regions.map((x) => <tr key={x.name}><td className="!py-1 !font-sans">{x.name}</td><td className="!py-1">US${num(x.value)}m</td><td className="!py-1 muted">{((x.value / r.total!) * 100).toFixed(0)}%</td></tr>)}
                </tbody></table>
              ) : <p className="muted">{r.status}: {r.note}</p>}
              {r.basis && <p className="mt-1 text-[11.5px] dim">Basis: {r.basis}.</p>}
              <p className="text-[11.5px]">Source: {src(r.source)}</p>
            </div>
          ))}
        </Panel>
        <Panel title="NVIDIA supply chain (named in the 10-K)">
          <table className="tt"><tbody>
            {g.supply_chain.map((s) => <tr key={s.to}><td className="!font-sans">{s.to}<div className="text-[11px] dim">{s.place}</div></td><td className="!font-sans !text-[12px] muted">{s.role}</td></tr>)}
          </tbody></table>
          <p className="px-4 py-3 text-[11.5px] dim">Source: {src("nvda10k")}, filed {longDate(g.sources.nvda10k?.filed)}. Places are the suppliers&apos; home cities, drawn approximately; the 10-K does not say which plants are used.</p>
        </Panel>
        <Panel title="Not plotted">
          <ul className="px-4 py-3 text-[12.5px] muted">{g.not_plotted.map((n) => <li key={n.ticker}><b className="mono">{n.ticker}</b>: {n.reason}</li>)}</ul>
        </Panel>
      </div>
    </div>
  );
}
