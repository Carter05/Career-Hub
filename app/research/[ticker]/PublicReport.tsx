// Public-company research report. Order follows the brief: header → thesis → overview → drivers → valuation →
// risks and catalysts → what would change my mind → downloads → sources and method.
import Link from "next/link";
import { type CoverageEntry, tearsheetPdf } from "@/lib/coverage";
import { type PublicCompany, headline, reverseDcf, impliedRevenueCagr, scenarioSeries, segments, val, pairVal, sourceRefs } from "@/lib/research";
import { money, pct, mult, big, num, byUnit, longDate, shortPeriod, isNum, axisBig } from "@/lib/format";
import { Section, ModelSource, Computed, DataTable, Tile, Bullets, Crumbs } from "@/app/components/ui";
import { FootballField, LineChart, PriceHistory, Heatmap, Legend, SCEN } from "@/app/components/charts";

/** axis formatter for a sensitivity grid's row/column values */
export function axisFmt(values: number[], label: string, cur: string) {
  const small = values.every((v) => Math.abs(v) < 1);
  if (small) return values.some((v) => v < 0) ? (v: number) => pct(v, 1, true) : (v: number) => pct(v, 1);
  if (/multiple|ev\/ebitda/i.test(label)) return (v: number) => mult(v);
  return (v: number) => num(v, 1);
}

export function PublicReport({ c, entry }: { c: PublicCompany; entry: CoverageEntry }) {
  const m = c.model, cur = m.profile.currency === "USD" ? "US$" : m.profile.currency;
  const h = headline(c);
  const fmt = (v: number) => money(v, cur);
  const fmt0 = (v: number) => money(v, cur, 0);
  const rd = reverseDcf(m, h.price);
  const rc = impliedRevenueCagr(m, h.price);
  const seg = segments(m);
  const xl = m.forecast.periods.map(shortPeriod);
  const thesis = c.narrative.thesis.length ? c.narrative.thesis : m.takeaways;
  const file = c.model_file.split("/").pop()!;
  const legend = (["Bear", "Base", "Bull"] as const).map((k) => ({ label: k, color: SCEN[k] }));
  const driver = (label: string) => scenarioSeries(m, label);
  const crossChecks = m.dcf.cross_checks;
  const street = m.stock.targets;

  return (
    <article className="mx-auto max-w-6xl px-5 pb-10 pt-8 sm:px-8">
      <Crumbs items={[{ href: "/", label: "Research" }, { label: `${c.name} (${c.ticker})` }]} />

      {/* ---------- Header ---------- */}
      <header className="mt-6">
        <p className="kicker">{m.profile.exchange} · Equity research · Model as of {longDate(c.as_of)}</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-[2.6rem] sm:text-[3.2rem]">{m.profile.company}</h1>
          <p className="serif rounded-sm border border-ink px-3 py-1 text-[1.25rem]" title={h.ratingRule}>{h.rating}</p>
        </div>
        <p className="serif mt-3 max-w-3xl text-[1.3rem] text-ink/85">{m.cover.headline}</p>
        <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-5">
          <Tile label="Price" value={fmt(h.price)} note={`Close, ${longDate(h.priceDate)} (model price, not live)`} />
          <Tile label="Fair value (base DCF)" value={fmt(h.fairValue)} note={h.fairValueNote} accent />
          <Tile label="Fair-value range" value={<span className="text-[1.45rem]">{fmt0(h.rangeLow)}–{fmt0(h.rangeHigh)}</span>} note={h.rangeBasis} />
          <Tile label="Upside to base" value={pct(h.upside, 1, true)} note={h.ratingRule} />
          <Tile label="1-year target" value={fmt(h.target)} note={h.targetNote} />
        </div>
        <ModelSource file={c.model_file} sheet="Summary, DCF, Football_Field" asOf={c.as_of} />
        <nav aria-label="On this page" className="no-print mt-8 flex flex-wrap gap-x-5 gap-y-1 text-[13.5px] text-muted">
          {[["thesis", "Thesis"], ["business", "Business"], ["drivers", "Drivers"], ["valuation", "Valuation"], ["stock", "Stock"], ["risks", "Risks & catalysts"], ["mind", "Change my mind"], ["downloads", "Downloads"], ["sources", "Sources"]].map(([id, l]) => <a key={id} href={`#${id}`}>{l}</a>)}
        </nav>
      </header>

      {/* ---------- Thesis ---------- */}
      <Section id="thesis" kicker="In three points" title="Thesis">
        <div className="serif max-w-3xl text-[1.2rem] leading-snug"><Bullets items={thesis} /></div>
        <ModelSource file={c.model_file} sheet="Inputs (summary takeaways)" asOf={c.as_of} />
      </Section>

      {/* ---------- Business overview ---------- */}
      <Section id="business" kicker="Business overview" title="What the company sells, and how fast it has grown"
        lead={c.narrative.overview.length ? <div className="prose-r">{c.narrative.overview.map((p, i) => <p key={i}>{p}</p>)}</div>
          : <p>Revenue {big(seg.total.at(-1)!, cur)} in {seg.years.at(-1)}, up from {big(seg.total[0], cur)} in {seg.years[0]}. Reported segments below.</p>}>
        <div className="grid gap-10 lg:grid-cols-[3fr_2fr]">
          <div>
            <DataTable caption={`Revenue by segment (${m.profile.currency} millions)`} labelHeader="Segment"
              rows={[...seg.rows.map((r) => ({ label: r.label, ...Object.fromEntries(seg.years.map((y, i) => [y, r.values[i]])) })), { label: "Total revenue", ...Object.fromEntries(seg.years.map((y, i) => [y, seg.total[i]])) }]}
              cols={seg.years} fmt={(v) => num(v as number)} totals={["Total revenue"]} />
            <ModelSource file={c.model_file} sheet="Historicals" asOf={c.as_of} extra="Historicals come from company filings (Sources #1–2)." />
          </div>
          <div>
            <h3>Share of {seg.years.at(-1)} revenue</h3>
            <ul className="mt-4 space-y-3">
              {seg.rows.map((r) => {
                const share = r.values.at(-1)! / seg.total.at(-1)!;
                return (
                  <li key={r.label}>
                    <div className="flex justify-between text-[14px]"><span>{r.label}</span><span className="tabular-nums">{pct(share)}</span></div>
                    <div className="mt-1 h-2 rounded-sm bg-rule/60"><div className="h-2 rounded-sm bg-ink" style={{ width: `${share * 100}%` }} /></div>
                  </li>
                );
              })}
            </ul>
            <h3 className="mt-8">Scenarios in the model</h3>
            <dl className="mt-3 space-y-2 text-[14.5px]">
              {m.scenario_definitions.map((s) => (
                <div key={s.case} className="flex gap-3"><dt className="w-12 shrink-0 font-medium" style={{ color: SCEN[s.case as "Bear"] }}>{s.case}</dt><dd>{s.definition}</dd></div>
              ))}
            </dl>
          </div>
        </div>
      </Section>

      {/* ---------- Key drivers ---------- */}
      <Section id="drivers" kicker="Key drivers" title="Revenue, margin and cash flow by scenario"
        lead={<p>The forecast that feeds the DCF, for each case. {xl[0]} is reported; later years are model estimates.</p>}>
        <Legend items={legend} />
        <div className="mt-4 grid gap-8 md:grid-cols-3">
          {([["Total revenue", "Revenue", (v: number) => axisBig(v)], ["EBITDA margin", "EBITDA margin", (v: number) => pct(v, 0)], ["Unlevered FCF", "Unlevered free cash flow", (v: number) => axisBig(v)]] as const).map(([label, title, f]) => {
            const s = driver(label);
            return (
              <div key={label}>
                <h3 className="text-[1.05rem]">{title}</h3>
                <LineChart title={`${title} by scenario (${m.profile.currency})`} xLabels={xl} xTickEvery={5} fmt={f} height={230} width={360} zero={label === "Unlevered FCF"}
                  series={(["Bear", "Base", "Bull"] as const).map((k) => ({ label: k, color: SCEN[k], values: s[k] }))} />
              </div>
            );
          })}
        </div>
        <details className="mt-4">
          <summary className="note cursor-pointer">Show the numbers (base case, selected forecast)</summary>
          <div className="mt-3">
            <DataTable rows={m.forecast.cases.Base.rows.filter((r) => ["Total revenue", "Revenue growth", "EBITDA margin", "EBIT margin", "Unlevered FCF"].includes(r.label))} cols={m.forecast.periods} cur={cur} />
          </div>
        </details>
        <ModelSource file={c.model_file} sheet="Forecast" asOf={c.as_of} />
      </Section>

      {/* ---------- Valuation ---------- */}
      <Section id="valuation" kicker="Valuation" title="What it is worth, five ways"
        lead={<p>The lead value is a perpetuity-growth DCF (base case). An exit-multiple DCF, trading comparables, the street&apos;s targets and a statistical price range check it.</p>}>
        <h3>Football field</h3>
        <FootballField title={`${c.name} valuation range by method`} fmt={fmt0}
          rows={m.football_field.filter((r) => r.label !== "Current price").map((r) => ({ label: r.label, low: r.Low as number, high: r.High as number, basis: String(r.Basis ?? ""), emphasis: r.label === "DCF perpetuity" }))}
          markers={[{ label: "Price", value: h.price, color: "#14284B" }, { label: "Base DCF", value: h.base, color: SCEN.Base, dash: true }]} />
        <DataTable rows={m.football_field} cols={[{ key: "Low", fmt: (v) => fmt(v as number) }, { key: "High", fmt: (v) => fmt(v as number) }, { key: "Basis", fmt: (v) => String(v ?? "") }]} labelHeader="Method" />
        <ModelSource file={c.model_file} sheet="Football_Field" asOf={c.as_of} />

        <div className="mt-12 grid gap-10 lg:grid-cols-2">
          <div>
            <h3>DCF scenarios</h3>
            <DataTable rows={m.dcf.scenarios} cols={["Bear", "Base", "Bull"]} cur={cur} emphasis={["Value per share (perpetuity)"]} />
            <ModelSource file={c.model_file} sheet="DCF (scenario table)" asOf={c.as_of} />
          </div>
          <div>
            <h3>From enterprise value to value per share</h3>
            <DataTable rows={m.dcf.bridge} cols={[{ key: "Perpetuity", label: "Perpetuity (lead)" }, { key: "Exit (check)", label: "Exit multiple (check)" }]} cur={cur}
              totals={["Enterprise value", "Equity value"]} emphasis={["Value per share"]} />
            <ModelSource file={c.model_file} sheet="DCF (equity bridge)" asOf={c.as_of} extra={`${m.profile.currency} millions unless marked.`} />
          </div>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-2">
          <div>
            <h3>Discount rate (WACC)</h3>
            <DataTable rows={m.wacc} cols={[{ key: "Value" }, { key: "Logic", fmt: (v) => String(v ?? "") }]} cur={cur} emphasis={["WACC"]} />
            <ModelSource file={c.model_file} sheet="WACC" asOf={c.as_of} />
          </div>
          <div>
            <h3>Cross-checks</h3>
            <table className="data mt-1">
              <tbody>
                {crossChecks.map((r) => <tr key={r.label}><td>{r.label}</td><td>{byUnit(r.value as number, r.unit, cur)}</td></tr>)}
                <tr><td>Terminal value share of enterprise value</td><td>{pct(val(m.dcf.bridge, "Terminal value % EV", "Perpetuity"))}</td></tr>
              </tbody>
            </table>
            <p className="note mt-2">The implied exit multiple is the EV/EBITDA the perpetuity terminal value equals; compare it with the {mult(pairVal(m.dcf.terms, "Exit multiple (case)"), 0)} used in the exit-multiple DCF and the peer medians below.</p>
            <ModelSource file={c.model_file} sheet="DCF (cross-checks)" asOf={c.as_of} />

            <h3 className="mt-8">Reverse DCF: what growth is priced in?</h3>
            <div className="mt-2 space-y-3 text-[15px]">
              <p>At {fmt(h.price)}, the market pays for <strong>{pct(rd.scale, 0)}</strong> of the base case&apos;s cash flows (every year scaled alike).</p>
              {rd.impliedGrowth != null && rd.modelGrowth != null
                ? <p>Equivalently, free cash flow would need to grow <strong>{pct(rd.impliedGrowth)}</strong> a year from {shortPeriod(rd.startYear)} ({big(rd.startUfcf, cur)}) to {shortPeriod(rd.endYear)}, then at the model&apos;s terminal rate. The base case assumes {pct(rd.modelGrowth)}.</p>
                : <p>A constant growth rate can&apos;t be solved here because free cash flow in {shortPeriod(rd.startYear)} is negative ({big(rd.startUfcf, cur)}), so only the scaling view applies.</p>}
              {rc && <p>Read off the three scenarios, the price sits {rc.position}{rc.cagr != null ? <>, consistent with a {rc.label.replace("Revenue CAGR", "revenue CAGR")} of about <strong>{pct(rc.cagr)}</strong></> : ""}.</p>}
            </div>
            <Computed>Re-uses the model&apos;s own discount factors, terminal-value multiple and equity bridge (tested to reproduce its enterprise value exactly); only the cash flows change.</Computed>
          </div>
        </div>

        <div className="mt-12">
          <h3>Trading comparables</h3>
          <DataTable labelHeader="Company" rows={[...m.comps.peers, { label: "Peer statistics", section: true }, ...m.comps.stats, m.comps.company.multiples]}
            cols={[{ key: "Ticker", fmt: (v) => String(v ?? "") }, { key: "Mkt cap", label: "Mkt cap (M)", fmt: (v) => num(v as number) }, { key: "EV/Rev NTM", fmt: (v) => mult(v as number) }, { key: "EV/EBITDA NTM", fmt: (v) => mult(v as number) }, { key: "P/E NTM", fmt: (v) => mult(v as number) }, { key: "EV/EBITDA TTM", fmt: (v) => mult(v as number) }, { key: "P/E TTM", fmt: (v) => mult(v as number) }, { key: "FCF yield", fmt: (v) => pct(v as number) }]}
            emphasis={[m.comps.company.multiples.label, "Median"]} />
          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            <div>
              <DataTable caption="Value per share implied by peer multiples × consensus NTM figures" labelHeader="Peer statistic" rows={m.comps.implied}
                cols={["EV/Rev NTM", "EV/EBITDA NTM", "P/E NTM"].map((k) => ({ key: k, fmt: (v) => fmt(v as number) }))} emphasis={["Median"]} />
            </div>
            <p className="note self-end">“n.m.” = not meaningful (negative or above the model&apos;s cap). NTM = next twelve months, consensus. Consensus inputs: NTM revenue {big(m.comps.company.ntm_revenue as number, cur)}, EBITDA {big(m.comps.company.ntm_ebitda as number, cur)}, EPS {fmt(m.comps.company.ntm_eps as number)}.</p>
          </div>
          <ModelSource file={c.model_file} sheet="Comps" asOf={c.as_of} />
        </div>

        <div className="mt-12">
          <h3>Sensitivity tables</h3>
          <div className="mt-4 grid gap-10 lg:grid-cols-2">
            {m.sensitivities.map((g) => (
              <Heatmap key={g.title} grid={g} fmtCell={fmt0} fmtRow={axisFmt(g.rows, g.rowLabel, cur)} fmtCol={axisFmt(g.cols, g.colLabel, cur)} refValue={h.price} refLabel={`the ${fmt(h.price)} price`} base={{ r: 2, c: 2 }} />
            ))}
          </div>
          <ModelSource file={c.model_file} sheet="Sensitivities" asOf={c.as_of} extra="Δ = change from the model's assumption." />
        </div>

        <div className="mt-12">
          <h3>Price projection (model output)</h3>
          <p className="mt-1 max-w-3xl text-[15px] text-ink/85">Where each scenario puts the share price over five years, with the statistical 10th–90th percentile range from historical volatility ({pct(m.price_projection.volatility as number, 0)} a year). A forecast, not a promise.</p>
          <div className="mt-3"><Legend items={[...legend, { label: "P10–P90 range", color: "#9DB2DA" }, { label: "Price", color: "#14284B", dash: true }]} /></div>
          <LineChart title="Projected share price by scenario" xLabels={m.price_projection.chart.map((r) => String(r.label).slice(0, 4))} fmt={fmt0} height={340}
            series={(["Bear", "Base", "Bull"] as const).map((k) => ({ label: k, color: SCEN[k], values: m.price_projection.chart.map((r) => r[k] as number) }))}
            band={{ label: "P10–P90", low: m.price_projection.chart.map((r) => r.P10 as number), high: m.price_projection.chart.map((r) => r.P90 as number) }}
            hline={[{ label: "Price", value: h.price, color: "#14284B" }]} />
          <details className="mt-3">
            <summary className="note cursor-pointer">Show the projection table</summary>
            <div className="mt-3"><DataTable rows={m.price_projection.output} cols={[{ key: "Bear", fmt: (v) => fmt(v as number) }, { key: "Base", fmt: (v) => fmt(v as number) }, { key: "Bull", fmt: (v) => fmt(v as number) }, { key: "Prob-weighted", fmt: (v) => fmt(v as number) }, { key: "Upside", fmt: (v) => pct(v as number, 1, true) }, { key: "Annual return", fmt: (v) => pct(v as number, 1, true) }]} /></div>
          </details>
          <ModelSource file={c.model_file} sheet="Price_Projection" asOf={c.as_of} />
        </div>
      </Section>

      {/* ---------- Stock ---------- */}
      <Section id="stock" kicker="The stock" title="Price history and the street"
        lead={<p>Daily closes saved in the model up to the valuation date. Dots mark events noted in the model; dashed lines are the DCF values.</p>}>
        <PriceHistory title={`${c.ticker} daily close with DCF values`} bars={m.stock.prices} events={m.stock.events} fmt={fmt0}
          levels={[{ label: "Bull", value: h.bull, color: SCEN.Bull }, { label: "Base", value: h.base, color: SCEN.Base }, { label: "Bear", value: h.bear, color: SCEN.Bear }]} />
        <div className="mt-8 grid gap-10 lg:grid-cols-3">
          <table className="data">
            <caption>Trading statistics</caption>
            <tbody>
              {Object.entries(m.stock.stats).map(([k, v]) => <tr key={k}><td>{k}</td><td>{!isNum(v) ? String(v) : /^(Current price|52-week (high|low))/.test(k) ? fmt(v) : /^Beta/.test(k) ? num(v, 2) : pct(v)}</td></tr>)}
            </tbody>
          </table>
          <div>
            <table className="data">
              <caption>Street view</caption>
              <tbody>
                <tr><td>Analysts: buy / hold / sell</td><td>{num(m.stock.analysts.buy as number)} / {num(m.stock.analysts.hold as number)} / {num(m.stock.analysts.sell as number)}</td></tr>
                <tr><td>Consensus rating</td><td>{String(m.stock.analysts.consensus ?? "–")}</td></tr>
                <tr><td>Target low / median / high</td><td>{fmt0(street.low as number)} / {fmt0(street.median as number)} / {fmt0(street.high as number)}</td></tr>
                <tr><td>Median target vs price</td><td>{pct(street.median_vs_price as number, 1, true)}</td></tr>
                <tr><td>Short interest (% float)</td><td>{pct(m.stock.short_interest as number)}</td></tr>
              </tbody>
            </table>
          </div>
          <DataTable caption="Total return vs benchmarks" rows={m.stock.returns.filter((r) => !r.section)} cols={["Company", "Index 1", "Peer avg"].map((k) => ({ key: k, fmt: (v) => pct(v as number, 1, true) }))} />
        </div>
        <div className="mt-8 grid gap-10 lg:grid-cols-2">
          <DataTable caption="Consensus vs model" rows={m.stock.consensus_vs_model.filter((r) => !r.section)} cols={["FY+1 street", "FY+1 model", "FY+2 street", "FY+2 model"].map((k) => ({ key: k, fmt: (v, r) => (r.label === "EPS" ? fmt(v as number) : big(v as number, cur)) }))} />
          <DataTable caption="Valuation vs own history and peers" rows={m.stock.valuation_vs_history} cols={["Current", "Own 5Y avg", "Peer median"].map((k) => ({ key: k, fmt: (v, r) => (/yield/i.test(r.label) ? pct(v as number) : mult(v as number)) }))} />
        </div>
        <ModelSource file={c.model_file} sheet="Stock_Analysis" asOf={c.as_of} extra={`${m.stock.index_note}. ${m.stock.consensus_vs_model.filter((r) => r.section).map((r) => r.label).join(". ")}.`} />
      </Section>

      {/* ---------- Risks and catalysts ---------- */}
      <Section id="risks" kicker="Risks and catalysts" title="What could go wrong, and what is coming up">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h3>Risks</h3>
            <div className="mt-3">
              <Bullets items={[...m.stock.thesis.bear.map((b) => <span key={b.point}>{b.point} <span className="tabular-nums text-muted">({String(b.metric)})</span></span>), ...c.narrative.risks]} />
            </div>
          </div>
          <div>
            <h3>Catalysts</h3>
            <table className="data mt-3">
              <thead><tr><th scope="col">Event</th><th scope="col">Date</th></tr></thead>
              <tbody>{m.stock.catalysts.map((k) => <tr key={String(k.event)}><td>{String(k.event)}</td><td className="whitespace-nowrap">{longDate(k.date)}</td></tr>)}</tbody>
            </table>
            {c.narrative.catalysts.length > 0 && <div className="mt-4"><Bullets items={c.narrative.catalysts} /></div>}
          </div>
        </div>
        <ModelSource file={c.model_file} sheet="Stock_Analysis (thesis, catalysts)" asOf={c.as_of} />
      </Section>

      <Section id="mind" kicker="Discipline" title="What would change my mind"
        lead={c.narrative.change_my_mind.length ? undefined : <p>The rating rests on the case for. If the evidence moves towards the case against, the view changes. Each point comes with the measure that tracks it.</p>}>
        {c.narrative.change_my_mind.length > 0
          ? <Bullets items={c.narrative.change_my_mind} />
          : (
            <div className="grid gap-8 md:grid-cols-2">
              {(["bull", "bear"] as const).map((k) => (
                <div key={k}>
                  <h3 style={{ color: k === "bull" ? SCEN.Bull : SCEN.Bear }}>{k === "bull" ? "The case for" : "The case against"}</h3>
                  <table className="data mt-2"><tbody>{m.stock.thesis[k].map((t) => <tr key={t.point}><td>{t.point}</td><td>{String(t.metric)}</td></tr>)}</tbody></table>
                </div>
              ))}
            </div>
          )}
      </Section>

      {/* ---------- Downloads ---------- */}
      <Section id="downloads" kicker="Downloads" title="The model and the one-pager">
        <ul className="grid gap-4 sm:grid-cols-3">
          <li className="border border-rule bg-paper p-5"><a className="serif text-[1.15rem]" href={`/downloads/models/${file}`}>Valuation model (.xlsx)</a><p className="note mt-1">Every number on this page, with formulas. Blue cells on Inputs drive it.</p></li>
          <li className="border border-rule bg-paper p-5">{tearsheetPdf(c)
            ? <><a className="serif text-[1.15rem]" href={tearsheetPdf(c)!}>One-page tear sheet (PDF)</a><p className="note mt-1">Made from this model version. Also as a <a href={`/research/${c.ticker.toLowerCase()}/tearsheet/`}>print page</a>.</p></>
            : <><a className="serif text-[1.15rem]" href={`/research/${c.ticker.toLowerCase()}/tearsheet/`}>One-page tear sheet</a><p className="note mt-1">Print → Save as PDF.</p></>}</li>
          {entry.deck ? <li className="border border-rule bg-paper p-5"><a className="serif text-[1.15rem]" href={entry.deck}>Pitch deck</a></li>
            : <li className="border border-dashed border-rule p-5 text-muted"><span className="serif text-[1.15rem]">Pitch deck</span><p className="note mt-1">No deck for this company yet.</p></li>}
        </ul>
      </Section>

      {/* ---------- Sources & method ---------- */}
      <Section id="sources" kicker="Sources and methodology" title="Where every number comes from">
        <div className="max-w-3xl space-y-3 text-[15px]">
          <p>Every figure on this page is read from the downloadable model by <code>npm run export-models</code>; the site&apos;s build fails if any number differs from the workbook. The model&apos;s integrity checks: <strong>{m.checks.items.filter((i) => i.pass).length} of {m.checks.items.length} pass</strong>{m.checks.master ? " (master check TRUE)" : ""}. Prices are closes on the valuation date, not live quotes. Full method: <Link href="/method/">Method</Link>.</p>
          {m.cover.disclosure && <p className="note">Model note: {m.cover.disclosure}</p>}
        </div>
        <details className="mt-6" open>
          <summary className="note cursor-pointer">Key inputs and their sources</summary>
          <div className="mt-3 overflow-x-auto">
            <table className="data">
              <thead><tr><th scope="col">Input</th><th scope="col">Value</th><th scope="col">Type</th><th scope="col">Source</th><th scope="col" className="!text-left">Note</th></tr></thead>
              <tbody>{m.inputs.map((r) => (
                <tr key={r.label}><td>{r.label}</td><td>{byUnit(r.Value as number, r.Unit as string, cur)}</td><td>{String(r.Type)}</td>
                  <td>{sourceRefs(m, r.Source).length ? sourceRefs(m, r.Source).map((s) => <a key={s!.n} href={`#src-${s!.n}`} className="ml-1">#{s!.n}</a>) : <span className="text-muted">Model assumption</span>}</td>
                  <td className="!text-left">{String(r.Note ?? "")}</td></tr>))}
              </tbody>
            </table>
          </div>
        </details>
        <h3 className="mt-10">Sources</h3>
        <ol className="mt-3 space-y-2 text-[14px]">
          {m.sources.map((s) => (
            <li key={s.n} id={`src-${s.n}`} className="grid grid-cols-[2.2rem_1fr] scroll-mt-24">
              <span className="tabular-nums text-muted">{s.n}.</span>
              <span>{s.url ? <a href={s.url} rel="noopener">{s.title}</a> : s.title}. {s.publisher}. Accessed {longDate(s.accessed)}.{s.verify && <span className="ml-2 rounded-sm bg-bear/10 px-1.5 text-[12px] text-bear">Not verified: {s.verify.toLowerCase().replace(/^verify\s*/, "") || "check figure"}</span>}</span>
            </li>
          ))}
        </ol>
      </Section>
    </article>
  );
}
