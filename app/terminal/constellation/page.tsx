import type { Metadata } from "next";
import { loadCoverage } from "@/lib/coverage";
import { geo } from "@/lib/terminal";
import { Panel, CO } from "../components/bits";
import { Constellation, type CNode, type CLink } from "../components/Constellation";

export const metadata: Metadata = { title: "Constellation" };

export default function ConstellationPage() {
  const cov = loadCoverage().companies, g = geo();
  const nodes: CNode[] = [], links: CLink[] = [];
  const add = (n: CNode) => { if (!nodes.some((x) => x.id === n.id)) nodes.push(n); };
  for (const c of cov) {
    add({ id: c.ticker, label: `${c.ticker} · ${c.name}`, kind: "company", ticker: c.ticker, covered: true, color: CO[c.ticker] ?? "#7BC4D6", val: 14 });
    for (const t of c.themes ?? []) { add({ id: `theme:${t}`, label: t, kind: "theme", color: "#56658A", val: 4 }); links.push({ source: c.ticker, target: `theme:${t}`, kind: "theme" }); }
  }
  for (const s of g.supply_chain) {
    add({ id: `sup:${s.to}`, label: `${s.to} (${s.role})`, kind: "supplier", color: "#22D3EE", val: 6 });
    links.push({ source: `sup:${s.to}`, target: s.from, kind: "supply" });
  }
  const themes = nodes.filter((n) => n.kind === "theme");
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
      <Panel title="Coverage constellation" right={<span className="dim text-[11.5px]">Click a company to open it · drag to turn</span>}>
        <Constellation nodes={nodes} links={links} />
        <div className="flex flex-wrap gap-4 px-4 pb-3 text-[11.5px]">
          <span className="mono flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "#56658A" }} />theme</span>
          <span className="mono flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "#22D3EE" }} />supplier (10-K)</span>
          {Object.entries(CO).map(([t, c]) => <span key={t} className="mono flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: c }} />{t}</span>)}
        </div>
      </Panel>
      <Panel title="Links">
        <div className="px-4 py-3 text-[13px]">
          <p className="mono text-[11px] uppercase tracking-[.12em] dim">By theme</p>
          <ul className="mt-1">{themes.map((t) => <li key={t.id} className="py-0.5"><span className="muted">{t.label}:</span> {links.filter((l) => l.target === t.id).map((l) => l.source).join(", ")}</li>)}</ul>
          <p className="mono mt-4 text-[11px] uppercase tracking-[.12em] dim">Supply chain</p>
          <ul className="mt-1">{g.supply_chain.map((s) => <li key={s.to} className="py-0.5">{s.from} ← {s.to} <span className="muted">({s.role})</span></li>)}</ul>
          <p className="mt-4 text-[11.5px] dim">Themes come from data/coverage.json (the author&apos;s tags); supplier links from NVIDIA&apos;s 10-K. Add a company with <span className="mono">npm run add-company</span> and it appears here.</p>
        </div>
      </Panel>
    </div>
  );
}
