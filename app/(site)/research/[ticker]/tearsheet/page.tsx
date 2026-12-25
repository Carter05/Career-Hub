// One-page tear sheet (Letter/A4). Same numbers as the full report, from the same exported model.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadCoverage, loadCompany } from "@/lib/coverage";
import { isPublic, isPrivate, headline, reverseDcf, type PublicCompany, type PrivateCompany } from "@/lib/research";
import { money, pct, mult, num, longDate, shortPeriod, byUnit } from "@/lib/format";
import { FootballField, SCEN } from "@/app/components/charts";
import { BRAND } from "@/lib/brand";

export const dynamicParams = false;
export function generateStaticParams() {
  return loadCoverage().companies.filter((c) => c.status === "published").map((c) => ({ ticker: c.ticker.toLowerCase() }));
}
export async function generateMetadata({ params }: { params: Promise<{ ticker: string }> }): Promise<Metadata> {
  const c = loadCompany((await params).ticker);
  return c ? { title: `${c.name}: tear sheet`, robots: { index: false } } : {};
}

function Head({ title, sub, rating }: { title: string; sub: string; rating?: string }) {
  return (
    <header className="flex items-end justify-between border-b-2 border-ink pb-2">
      <div><p className="kicker !text-[10px]">{BRAND.name} · Equity research · {BRAND.owner}</p><h1 className="mt-1 text-[1.9rem]">{title}</h1><p className="text-[11px] text-muted">{sub}</p></div>
      {rating && <p className="serif border border-ink px-2.5 py-0.5 text-[1.1rem]">{rating}</p>}
    </header>
  );
}
const Fig = ({ l, v, n }: { l: string; v: string; n?: string }) => (
  <div className="border-t border-ink pt-1"><div className="text-[10px] text-muted">{l}</div><div className="serif text-[1.25rem] leading-tight tabular-nums">{v}</div>{n && <div className="text-[9.5px] text-muted">{n}</div>}</div>
);

function PublicSheet({ c }: { c: PublicCompany }) {
  const m = c.model, h = headline(c), rd = reverseDcf(m, h.price);
  const kf = m.summary.key_figures, years = Object.keys(kf[0]).filter((k) => k !== "label");
  return (
    <>
      <Head title={`${m.profile.company} (${c.ticker})`} sub={`${m.profile.exchange} · ${m.profile.currency} · model as of ${longDate(c.as_of)} · price is the close on that date`} rating={h.rating} />
      <div className="mt-3 grid grid-cols-5 gap-3">
        <Fig l="Price" v={money(h.price)} n={longDate(h.priceDate)} />
        <Fig l="Fair value (base DCF)" v={money(h.fairValue)} n={h.fairValueNote} />
        <Fig l="Fair-value range" v={`${money(h.rangeLow, "$", 0)}–${money(h.rangeHigh, "$", 0)}`} n={`US$ · ${h.rangeBasis}`} />
        <Fig l="Upside" v={pct(h.upside, 1, true)} n={h.ratingRule} />
        <Fig l="1-year target" v={money(h.target)} n={h.targetNote} />
      </div>
      <div className="mt-3 grid grid-cols-[1fr_1.25fr] gap-5 text-[11px]">
        <div>
          <h2 className="!text-[1rem]">Thesis</h2>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-[11.5px]">{(c.narrative.thesis.length ? c.narrative.thesis : m.takeaways).map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
        <div>
          <h2 className="!text-[1rem]">Scenarios (perpetuity DCF)</h2>
          <table className="data"><thead><tr><th />{(["Bear", "Base", "Bull"] as const).map((k) => <th key={k} style={{ color: SCEN[k] }}>{k}</th>)}</tr></thead>
            <tbody>{m.dcf.scenarios.filter((r) => /Value per share \(perp|Upside \(perp|Revenue CAGR|EBITDA margin/.test(r.label)).map((r) => <tr key={r.label}><td>{r.label}</td>{(["Bear", "Base", "Bull"] as const).map((k) => <td key={k}>{byUnit(r[k] as number, r.Unit as string)}</td>)}</tr>)}</tbody></table>
          <p className="mt-1 text-[9.5px] text-muted">{m.scenario_definitions.map((s) => `${s.case}: ${s.definition}`).join(" · ")}</p>
        </div>
      </div>
      <h2 className="mt-3 !text-[1rem]">Valuation by method</h2>
      <FootballField width={900} title="Valuation range by method" fmt={(v) => money(v, "US$", 0)}
        rows={m.football_field.filter((r) => r.label !== "Current price").map((r) => ({ label: r.label, low: r.Low as number, high: r.High as number, emphasis: r.label === "DCF perpetuity" }))}
        markers={[{ label: "Price", value: h.price, color: "#14284B" }, { label: "Base DCF", value: h.base, color: SCEN.Base, dash: true }]} />
      <div className="mt-2 grid grid-cols-[1.4fr_1fr] gap-5 text-[11px]">
        <div>
          <h2 className="!text-[1rem]">Key figures (base; {m.profile.currency} billions)</h2>
          <table className="data"><thead><tr><th />{years.map((y) => <th key={y}>{shortPeriod(y)}</th>)}</tr></thead>
            <tbody>{kf.map((r) => <tr key={r.label}><td className="whitespace-nowrap">{r.label.replace(/ \(M\)$/, "")}</td>{years.map((y) => { const v = r[y]; return <td key={y}>{typeof v !== "number" ? "–" : /margin|growth/i.test(r.label) ? pct(v, 0) : num(v / 1000, 0)}</td>; })}</tr>)}</tbody></table>
        </div>
        <div>
          <h2 className="!text-[1rem]">What the price implies</h2>
          <p className="mt-1">The price pays for {pct(rd.scale, 0)} of base-case cash flows{rd.impliedGrowth != null ? `; FCF growth of ${pct(rd.impliedGrowth)} a year vs ${pct(rd.modelGrowth!)} in the model` : ""}. Implied exit multiple {mult(m.dcf.cross_checks[0]?.value as number)}; WACC {pct(m.summary.valuation.find((r) => r.label === "WACC")?.Value as number)}. <span className="text-muted">(Reverse DCF computed from the model.)</span></p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-5 text-[11px]">
        <div><h2 className="!text-[1rem]">Risks</h2><ul className="mt-1 list-disc pl-4">{m.stock.thesis.bear.map((b) => <li key={b.point}>{b.point} ({String(b.metric)})</li>)}</ul></div>
        <div><h2 className="!text-[1rem]">Catalysts</h2><ul className="mt-1 list-disc pl-4">{m.stock.catalysts.map((k) => <li key={String(k.event)}>{longDate(k.date)}: {String(k.event)}</li>)}</ul></div>
      </div>
      <Foot c={c} />
    </>
  );
}

function PrivateSheet({ c }: { c: PrivateCompany }) {
  const m = c.model, cur = m.profile.currency;
  return (
    <>
      <Head title={m.profile.company} sub={`Private company · ${cur} ${m.profile.units} · ${m.profile.basis} · as of ${longDate(c.as_of)}`} />
      <div className="mt-3 grid grid-cols-5 gap-3">{m.summary.tiles.map((t) => <Fig key={t.title} l={t.title} v={typeof t.value === "number" ? (Math.abs(t.value) < 1 ? pct(t.value) : t.value < 20 ? mult(t.value) : num(t.value)) : String(t.value)} n={t.note} />)}</div>
      <div className="mt-4 grid grid-cols-[1.15fr_1fr] gap-5">
        <div>
          <h2 className="!text-[1rem]">Thesis</h2>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-[11.5px]">{(c.narrative.thesis.length ? c.narrative.thesis : m.takeaways).map((t) => <li key={t}>{t}</li>)}</ul>
          <h2 className="mt-3 !text-[1rem]">Equity value by method ({cur} 000)</h2>
          <FootballField width={520} title="Equity value by method" fmt={(v) => num(v)} rows={m.football_field.map((r) => ({ label: r.label, low: r.Low as number, high: r.High as number, emphasis: r.label === "Concluded range" }))}
            markers={[{ label: "Mid", value: m.summary.tiles[0].value as number, color: "#14284B" }]} />
        </div>
        <div className="text-[11px]">
          <h2 className="!text-[1rem]">Key figures ({cur} 000)</h2>
          <table className="data !text-[11px]"><thead><tr><th /><th>Low</th><th>Base</th><th>High</th></tr></thead>
            <tbody>{m.summary.key_figures.map((r) => <tr key={r.label}><td>{r.label}</td>{["Low", "Base", "High"].map((k) => <td key={k}>{/margin/i.test(r.label) ? pct(r[k] as number) : num(r[k] as number)}</td>)}</tr>)}</tbody></table>
          <h2 className="mt-3 !text-[1rem]">Revenue methods (base GCI)</h2>
          <table className="data !text-[11px]"><tbody>{m.summary.revenue_methods.map((r) => <tr key={r.label}><td>{r.label}</td><td>{num(r["Base GCI"] as number)}</td><td>{pct(r.Weight as number, 0)}</td></tr>)}</tbody></table>
        </div>
      </div>
      <div className="mt-3 text-[11px]"><h2 className="!text-[1rem]">Risks</h2><ul className="mt-1 list-disc pl-4">{m.risks.map((r) => <li key={r}>{r}</li>)}</ul></div>
      <Foot c={c} />
    </>
  );
}

function Foot({ c }: { c: PublicCompany | PrivateCompany }) {
  return (
    <footer className="mt-4 border-t border-rule pt-2 text-[9.5px] text-muted">
      <p>Source: {c.model_file.split("/").pop()} (all figures; {c.model.sources.length} numbered sources inside), as of {longDate(c.as_of)}. Full report and model: carter-alton-portfolio.vercel.app/research/{c.ticker.toLowerCase()}/. {c.model.cover.disclosure}</p>
      <p className="mt-0.5 font-medium text-ink">{BRAND.disclaimer}</p>
    </footer>
  );
}

export default async function TearSheet({ params }: { params: Promise<{ ticker: string }> }) {
  const t = (await params).ticker;
  const entry = loadCoverage().companies.find((x) => x.ticker.toLowerCase() === t && x.status === "published");
  const c = entry && loadCompany(entry.ticker);
  if (!c?.model) notFound();
  return (
    <article className="tearsheet mx-auto my-6 max-w-[8.1in] bg-paper p-8 shadow-sm print:m-0 print:max-w-none print:p-0 print:shadow-none">
      <p className="no-print mb-4 text-[13px] text-muted">One-page tear sheet. Print or save as PDF (Letter or A4, default margins). <a href={`/research/${t}/`}>Back to the full report</a></p>
      {isPublic(c) ? <PublicSheet c={c} /> : isPrivate(c) ? <PrivateSheet c={c} /> : null}
    </article>
  );
}
