import type { Metadata } from "next";
import { loadCoverage, type Status } from "@/lib/coverage";
import { Panel } from "../components/bits";

export const metadata: Metadata = { title: "Pipeline" };

const COLS: { key: Status; label: string; help: string }[] = [
  { key: "idea", label: "Idea", help: "On the radar, no work yet" },
  { key: "researching", label: "Researching", help: "Reading filings, building the story" },
  { key: "modelled", label: "Modelled", help: "Excel model built, checks passing" },
  { key: "published", label: "Published", help: "Research page and tear sheet live" },
];

export default function PipelinePage() {
  const cov = loadCoverage().companies;
  return (
    <Panel title="Coverage pipeline" right={<span className="dim text-[11.5px]">Move a company by changing its <span className="mono">status</span> in data/coverage.json</span>}>
      <div className="grid gap-3 p-4 md:grid-cols-4">
        {COLS.map((col) => {
          const items = cov.filter((c) => c.status === col.key);
          return (
            <div key={col.key} className="rounded-lg border p-3" style={{ borderColor: "var(--t-line)", background: "#08101F", minHeight: 220 }}>
              <div className="flex items-baseline justify-between"><b className="mono text-[12px] uppercase tracking-[.12em]">{col.label}</b><span className="mono dim">{items.length}</span></div>
              <p className="text-[11.5px] dim">{col.help}</p>
              <ul className="mt-3 grid gap-2">
                {items.map((c) => (
                  <li key={c.ticker}>
                    <a href={c.status === "published" ? `/terminal/${c.ticker.toLowerCase()}/` : "#"} className="block rounded-md border px-3 py-2 transition hover:border-cyan-400" style={{ borderColor: "var(--t-line)", background: "var(--t-panel)" }}>
                      <div className="mono font-semibold">{c.ticker}</div>
                      <div className="text-[12px] muted">{c.name}</div>
                      <div className="mt-1 flex flex-wrap gap-1">{(c.themes ?? []).map((t) => <span key={t} className="tag">{t}</span>)}<span className="tag">{c.kind}</span></div>
                    </a>
                  </li>
                ))}
                {!items.length && <li className="text-[12px] dim">Empty. Add one with <span className="mono">npm run add-company TICKER</span>.</li>}
              </ul>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
