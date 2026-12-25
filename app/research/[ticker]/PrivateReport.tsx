// Private-company report (United City Yachts and future private names): no share price, so no price chart, upside or
// reverse DCF. Instead: revenue triangulated four ways, an income statement by case, and equity value from comps,
// precedents and an SDE multiple, with a discount for lack of marketability (DLOM) and a size discount.
import Link from "next/link";
import { type CoverageEntry, tearsheetPdf } from "@/lib/coverage";
import { type PrivateCompany, row } from "@/lib/research";
import { money, pct, mult, num, byUnit, longDate } from "@/lib/format";
import { Section, ModelSource, DataTable, Tile, Bullets, Crumbs } from "@/app/components/ui";
import { FootballField, Bars, Heatmap } from "@/app/components/charts";
import { axisFmt } from "./PublicReport";

const spread = (r: Record<string, unknown>) => { const v = [r.Low, r.Mid, r.High].filter((x): x is number => typeof x === "number"); return `${pct(Math.min(...v), 0)}–${pct(Math.max(...v), 0)}`; };

export function PrivateReport({ c, entry }: { c: PrivateCompany; entry: CoverageEntry }) {
  const m = c.model, cur = m.profile.currency;
  const k = m.profile.units === "thousands" ? "k" : "";
  const fmtK = (v: number) => `${money(v, cur, 0)}${k}`;
  const [eq, evEbitda, range, margin, revenue] = m.summary.tiles;
  const concluded = row(m.summary.equity_value, "Concluded");
  const thesis = c.narrative.thesis.length ? c.narrative.thesis : m.takeaways;
  const dlom = m.comps.find((r) => r.label === "DLOM");
  const sizeDisc = m.comps.find((r) => r.label === "Size discount");
  const triangulated = m.revenue.find((r) => r.label === "Triangulated GCI");
  const file = c.model_file.split("/").pop()!;
  const caseCols = ["Low", "Mid", "High"];

  return (
    <article className="mx-auto max-w-6xl px-5 pb-10 pt-8 sm:px-8">
      <Crumbs items={[{ href: "/", label: "Research" }, { label: c.name }]} />
      <header className="mt-6">
        <p className="kicker">Private company · Valuation as of {longDate(c.as_of)}</p>
        <h1 className="mt-2 text-[2.6rem] sm:text-[3.2rem]">{m.profile.company}</h1>
        <p className="serif mt-3 max-w-3xl text-[1.3rem] text-ink/85">{m.cover.headline}</p>
        <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-5">
          <Tile label={eq.title} value={fmtK(eq.value as number)} note={eq.note} accent />
          <Tile label={range.title} value={<span className="text-[1.45rem]">{String(range.value)}</span>} note={range.note} />
          <Tile label={evEbitda.title} value={mult(evEbitda.value as number)} note={evEbitda.note} />
          <Tile label={revenue.title} value={fmtK(revenue.value as number)} note={revenue.note} />
          <Tile label={margin.title} value={pct(margin.value as number)} note={margin.note} />
        </div>
        <p className="note mt-3">{m.profile.basis}. {cur} {m.profile.units}. {m.cover.disclosure}</p>
        <ModelSource file={c.model_file} sheet="Summary" asOf={c.as_of} />
      </header>

      <Section id="thesis" kicker="In three points" title="Thesis">
        <div className="serif max-w-3xl text-[1.2rem] leading-snug"><Bullets items={thesis} /></div>
        <ModelSource file={c.model_file} sheet="Inputs (summary takeaways)" asOf={c.as_of} />
      </Section>

      <Section id="revenue" kicker="Revenue triangulation" title="No public accounts, so revenue is estimated four independent ways"
        lead={<p>Each method builds brokerage commission income (GCI) from different public evidence: listings, broker headcount, market share and an observed monthly run-rate. The weighted blend is the base case.{c.narrative.overview.length ? ` ${c.narrative.overview.join(" ")}` : ""}</p>}>
        <Bars title="Base-case GCI by method" fmt={fmtK}
          rows={m.summary.revenue_methods.map((r) => ({ label: r.label, value: r["Base GCI"] as number, note: `${fmtK(r["Base GCI"] as number)} · weight ${pct(r.Weight as number, 0)}` }))}
          refLine={triangulated ? { label: "Triangulated", value: triangulated.Base as number } : undefined} />
        <details className="mt-4">
          <summary className="note cursor-pointer">Show every revenue assumption (low / base / high)</summary>
          <div className="mt-3"><DataTable rows={m.revenue} cols={["Low", "Base", "High"]} cur={cur} emphasis={["Triangulated GCI", "Total revenue"]} /></div>
        </details>
        <ModelSource file={c.model_file} sheet="Revenue" asOf={c.as_of} extra="Every input carries a source number on the Inputs sheet." />
      </Section>

      <Section id="earnings" kicker="Earnings" title="From revenue to EBITDA and owner earnings (SDE)">
        <DataTable rows={m.income_statement} cols={["Low", "Base", "High"]} fmt={(v, r) => (/margin/i.test(r.label) ? pct(v as number) : num(v as number))}
          totals={["Total revenue", "Company dollar", "EBITDA"]} emphasis={["SDE"]} />
        <ModelSource file={c.model_file} sheet="Income_Stmt" asOf={c.as_of} extra={`${cur} ${m.profile.units}. SDE = EBITDA + owners' salary.`} />
      </Section>

      <Section id="valuation" kicker="Valuation" title="Equity value from three methods, discounted for size and illiquidity"
        lead={<p>Listed-peer multiples are cut by a size discount{sizeDisc ? ` (${spread(sizeDisc)})` : ""} and a discount for lack of marketability{dlom ? ` (DLOM ${spread(dlom)})` : ""}, because a small private firm cannot be sold as easily as a listed share. Precedent deals already price control, so they carry no DLOM.</p>}>
        <FootballField title={`${c.name} equity value by method`} fmt={fmtK}
          rows={m.football_field.map((r) => ({ label: r.label, low: r.Low as number, high: r.High as number, emphasis: r.label === "Concluded range" }))}
          markers={[{ label: "Concluded mid", value: concluded.Mid as number, color: "#14284B" }]} />
        <div className="mt-8 grid gap-10 lg:grid-cols-2">
          <div>
            <DataTable caption="Concluded equity value (weighted)" rows={m.summary.equity_value.filter((r) => r.label !== "Master check")}
              cols={[...caseCols.map((key) => ({ key, fmt: (v: unknown) => num(v as number) })), { key: "Weight", fmt: (v: unknown) => pct(v as number, 0) }]} totals={["Concluded"]} />
            <ModelSource file={c.model_file} sheet="Summary, Valuation" asOf={c.as_of} />
          </div>
          <div>
            <DataTable caption="Trading comparables, with size discount and DLOM" rows={m.comps} cols={caseCols} cur={cur} emphasis={["DLOM", "Equity value: comps"]} />
            <ModelSource file={c.model_file} sheet="Comps" asOf={c.as_of} />
          </div>
          <div>
            <DataTable caption="Precedent transactions" rows={m.precedents} cols={caseCols} cur={cur} emphasis={["Equity value: precedents"]} />
            <ModelSource file={c.model_file} sheet="Precedents" asOf={c.as_of} />
          </div>
          <div>
            <DataTable caption="Valuation summary" rows={m.valuation} cols={[...caseCols, { key: "Width", label: "Weight", fmt: (v: unknown) => (typeof v === "number" ? pct(v, 0) : "") }]} cur={cur} totals={["Concluded equity value"]} />
            <ModelSource file={c.model_file} sheet="Valuation" asOf={c.as_of} />
          </div>
        </div>
        <h3 className="mt-12">Sensitivity tables</h3>
        <div className="mt-4 grid gap-10 lg:grid-cols-2">
          {m.sensitivities.map((g) => (
            <Heatmap key={g.title} grid={g} fmtCell={(v) => num(v)} fmtRow={axisFmt(g.rows, g.rowLabel, cur)} fmtCol={axisFmt(g.cols, g.colLabel, cur)} refValue={g.values[2][2]} refLabel="the model case" base={{ r: 2, c: 2 }} />
          ))}
        </div>
        <ModelSource file={c.model_file} sheet="Sensitivities" asOf={c.as_of} extra={`${cur} ${m.profile.units}.`} />
        <details className="mt-6">
          <summary className="note cursor-pointer">Seasonality (monthly revenue and EBITDA, base case)</summary>
          <div className="mt-3"><DataTable rows={m.seasonality} cols={[{ key: "Weight", fmt: (v: unknown) => pct(v as number, 0) }, "Revenue", "Variable cost", "Fixed cost", "EBITDA"].map((x) => (typeof x === "string" ? { key: x, fmt: (v: unknown) => num(v as number) } : x))} labelHeader="Month" /></div>
          <ModelSource file={c.model_file} sheet="Seasonality" asOf={c.as_of} />
        </details>
      </Section>

      <Section id="risks" kicker="Risks" title="What could go wrong">
        <Bullets items={[...m.risks, ...c.narrative.risks]} />
        <ModelSource file={c.model_file} sheet="Inputs (key risks)" asOf={c.as_of} />
      </Section>

      {c.narrative.change_my_mind.length > 0 && (
        <Section id="mind" kicker="Discipline" title="What would change my mind"><Bullets items={c.narrative.change_my_mind} /></Section>
      )}

      <Section id="downloads" kicker="Downloads" title="The model and the one-pager">
        <ul className="grid gap-4 sm:grid-cols-3">
          <li className="border border-rule bg-paper p-5"><a className="serif text-[1.15rem]" href={`/downloads/models/${file}`}>Valuation model (.xlsx)</a><p className="note mt-1">Low / base / high on every input, with sources.</p></li>
          <li className="border border-rule bg-paper p-5">{tearsheetPdf(c)
            ? <><a className="serif text-[1.15rem]" href={tearsheetPdf(c)!}>One-page tear sheet (PDF)</a><p className="note mt-1">Made from this model version. Also as a <a href={`/research/${c.ticker.toLowerCase()}/tearsheet/`}>print page</a>.</p></>
            : <><a className="serif text-[1.15rem]" href={`/research/${c.ticker.toLowerCase()}/tearsheet/`}>One-page tear sheet</a><p className="note mt-1">Print → Save as PDF.</p></>}</li>
          {entry.deck ? <li className="border border-rule bg-paper p-5"><a className="serif text-[1.15rem]" href={entry.deck}>Pitch deck</a></li>
            : <li className="border border-dashed border-rule p-5 text-muted"><span className="serif text-[1.15rem]">Pitch deck</span><p className="note mt-1">No deck yet.</p></li>}
        </ul>
      </Section>

      <Section id="sources" kicker="Sources and methodology" title="Where every number comes from">
        <p className="max-w-3xl text-[15px]">Every figure is read from the downloadable model; the build fails if any differs. Model checks: <strong>{m.checks.items.filter((i) => i.pass).length} of {m.checks.items.length} pass</strong>. Inputs marked “Est.” are the author&apos;s estimates from the public evidence listed below. <Link href="/method/">Method</Link>.</p>
        <details className="mt-6">
          <summary className="note cursor-pointer">All inputs (low / base / high) and their sources</summary>
          <div className="mt-3 overflow-x-auto">
            <table className="data">
              <thead><tr><th scope="col">Input</th><th scope="col">Low</th><th scope="col">Base</th><th scope="col">High</th><th scope="col">Type</th><th scope="col">Source</th></tr></thead>
              <tbody>{m.inputs.map((r, i) => (
                <tr key={i}><td>{r.label}</td>{["Low", "Base", "High"].map((x) => <td key={x}>{byUnit(r[x] as number, r.Unit as string, cur)}</td>)}<td>{String(r.Type)}</td>
                  <td>{r.Source != null ? String(r.Source).split(/[,\s]+/).filter(Boolean).map((n) => <a key={n} href={`#src-${n}`} className="ml-1">#{n}</a>) : <span className="text-muted">Assumption</span>}</td></tr>))}
              </tbody>
            </table>
          </div>
        </details>
        <ol className="mt-8 space-y-2 text-[14px]">
          {m.sources.map((s) => (
            <li key={s.n} id={`src-${s.n}`} className="grid grid-cols-[2.2rem_1fr] scroll-mt-24">
              <span className="tabular-nums text-muted">{s.n}.</span>
              <span>{s.url ? <a href={s.url} rel="noopener">{s.title}</a> : s.title}. {s.publisher}. Accessed {longDate(s.accessed)}.{s.verify && <span className="ml-2 rounded-sm bg-bear/10 px-1.5 text-[12px] text-bear">Not verified</span>}</span>
            </li>
          ))}
        </ol>
      </Section>
    </article>
  );
}
