// Turns one valuation workbook into the `model` part of data/companies/<ticker>.json.
// Every number is read from the workbook by its row label and column header (never typed in, never recalculated),
// so the parity test can re-run this and prove the website shows exactly what Excel shows.
// Two layouts: "public" (Public_Company_Valuation_Template) and "private" (Private_Company_Valuation_Template).
import { Workbook, Sheet, Cell, colToNum, numToCol, excelDate } from "./xlsx";

export type Row = { label: string; section?: true; [col: string]: Cell | true | undefined };
type TableOpts = { labelCol?: string; firstCol?: string; lastCol?: string; untilEnd?: boolean; stop?: (label: string) => boolean };

const str = (v: Cell) => (v == null ? "" : String(v).trim());
const num = (v: Cell) => (typeof v === "number" ? v : null);

/** Header row → rows below it. Keys are the header texts. Stops at the first fully blank row (or the sheet end with untilEnd). */
export function table(s: Sheet, headerRow: number, o: TableOpts = {}): Row[] {
  const labelCol = colToNum(o.labelCol ?? "B");
  const first = colToNum(o.firstCol ?? numToCol(labelCol + 1));
  const last = colToNum(o.lastCol ?? numToCol(s.maxCol));
  const heads: [number, string][] = [];
  for (let c = first; c <= last; c++) { const h = s.at(c, headerRow); if (h != null && str(h) !== "") heads.push([c, typeof h === "number" ? String(h) : str(h)]); }
  const out: Row[] = [];
  for (let r = headerRow + 1; r <= s.maxRow; r++) {
    const label = str(s.at(labelCol, r));
    const vals = heads.map(([c]) => s.at(c, r));
    const blank = !label && vals.every((v) => v == null);
    if (blank) { if (o.untilEnd) continue; break; }
    if (o.stop?.(label)) break;
    const row: Row = { label };
    if (vals.every((v) => v == null)) row.section = true;
    heads.forEach(([, h], i) => { if (vals[i] != null) row[h] = vals[i]; });
    out.push(row);
  }
  return out;
}

const findStarts = (s: Sheet, prefix: string, col = "B", from = 1) => {
  for (let r = from; r <= s.maxRow; r++) if (str(s.at(col, r)).startsWith(prefix)) return r;
  throw new Error(`${s.name}: no row starting "${prefix}" in column ${col}`);
};
/** Lines of text under a heading (one per row in column B) until a blank row. */
const linesAfter = (s: Sheet, heading: string, col = "B") => {
  const out: string[] = [];
  for (let r = s.findRow(heading, col) + 1; r <= s.maxRow; r++) { const t = str(s.at(col, r)); if (!t) break; out.push(t.replace(/^•\s*/, "")); }
  return out;
};
/** Rows of label · unit (C) · value (D) from `start` until a blank row (DCF terms and cross-checks have no header row). */
const pairs = (s: Sheet, start: number) => {
  const out: { label: string; unit: string; value: Cell }[] = [];
  for (let r = start; r <= s.maxRow; r++) { const l = str(s.at("B", r)); if (!l) break; out.push({ label: l, unit: str(s.at("C", r)), value: s.at("D", r) }); }
  return out;
};
/** First row whose column C says "Unit" (the period header of Forecast-style sheets). */
const unitHeader = (s: Sheet) => { for (let r = 1; r <= s.maxRow; r++) if (str(s.at("C", r)) === "Unit") return r; throw new Error(`${s.name}: no Unit header`); };
/** Forecast = the selected case, then one block per scenario headed "Bear case · <definition>" etc. */
function splitCases(caseShown: string, rows: Row[]) {
  const cases: Record<string, { definition: string; rows: Row[] }> = {};
  const selected: Row[] = [];
  let cur: Row[] = selected;
  for (const r of rows) {
    const m = r.section && /^(Bear|Base|Bull) case · (.*)$/.exec(r.label);
    if (m) { cases[m[1]] = { definition: m[2], rows: [] }; cur = cases[m[1]].rows; continue; }
    cur.push(r);
  }
  const periods = Object.keys(rows.find((r) => !r.section && r.label === "Total revenue") ?? {}).filter((k) => k !== "label" && k !== "Unit");
  return { case_shown: caseShown, periods, selected, cases };
}
const kv = (s: Sheet, label: string, col = "C", labelCol = "B") => s.at(col, s.findRow(label, labelCol));

/** Five headline tiles (row of titles, values, notes) used on Cover and Summary of both layouts. */
function tiles(s: Sheet, firstTitle: string) {
  const r = s.findRow(firstTitle);
  return ["B", "E", "H", "K", "N"].map((c) => ({ title: str(s.at(c, r)), value: s.at(c, r + 1), note: str(s.at(c, r + 2)) }));
}

/** Sensitivity grids: a title row, a header "X ↓ Y →" row with the column values, then rows whose label is a number. */
function sensitivities(s: Sheet) {
  const grids: { title: string; rowLabel: string; colLabel: string; cols: number[]; rows: number[]; values: number[][] }[] = [];
  for (let r = 1; r <= s.maxRow; r++) {
    const b = str(s.at("B", r));
    if (b.startsWith("Helper")) break;
    if (!b.includes("↓")) continue;
    const [rowLabel, colLabel] = b.split("↓").map((x) => x.replace("→", "").trim());
    const cols: number[] = [];
    for (let c = colToNum("C"); c <= s.maxCol; c++) { const v = num(s.at(c, r)); if (v == null) break; cols.push(v); }
    const rows: number[] = [], values: number[][] = [];
    for (let k = r + 1; k <= s.maxRow; k++) {
      const lab = num(s.at("B", k)); if (lab == null) break;
      rows.push(lab); values.push(cols.map((_, i) => num(s.at(colToNum("C") + i, k)) as number));
    }
    grids.push({ title: str(s.at("B", r - 1)), rowLabel, colLabel, cols, rows, values });
  }
  return grids;
}

function inputs(s: Sheet): Row[] {
  return table(s, s.findRow("Input"), { untilEnd: true })
    .filter((r) => r.Type === "Fact" || r.Type === "Est.")
    .map((r) => ({ ...r, ...(r.Source != null ? { Source: Number(r.Source) || r.Source } : {}) }));
}
const sources = (wb: Workbook) => table(wb.sheet("Sources"), wb.sheet("Sources").findRow("#"))
  .map((r) => ({ n: Number(r.label), title: str(r.Title as Cell), publisher: str(r.Publisher as Cell), url: str(r.URL as Cell),
    accessed: typeof r.Accessed === "number" ? excelDate(r.Accessed) : str(r.Accessed as Cell), verify: str((r.Verify ?? null) as Cell) }));
function checks(wb: Workbook) {
  const s = wb.sheet("Checks");
  const items = table(s, s.findRow("Check"), { stop: (l) => l === "Master check" }).map((r) => ({ check: r.label, value: r.Value ?? null, pass: r.Pass === true }));
  return { master: kv(s, "Master check", "D") === true, items };
}
const cover = (wb: Workbook) => { const c = wb.sheet("Cover"); return { title: str(c.get("B4")), subtitle: str(c.get("B5")), headline: str(c.get("B7")), note: str(c.get("B15")), disclosure: str(c.get("B16")) }; };

export function extractPublic(wb: Workbook) {
  const I = wb.sheet("Inputs"), S = wb.sheet("Summary"), D = wb.sheet("DCF"), C = wb.sheet("Comps"), P = wb.sheet("Price_Projection"), A = wb.sheet("Stock_Analysis");
  const ticker = str(kv(I, "Ticker", "E"));
  const flowsHeader = (() => { for (let r = 1; r <= D.maxRow; r++) if (str(D.at("E", r)) === "Stub") return r; throw new Error("DCF: no Stub column"); })();
  const flowsEnd = flowsHeader + 1 + table(D, flowsHeader).length;
  const priceHeader = (() => { for (let r = 1; r <= P.maxRow; r++) if (str(P.at("D", r)) === "Year 1") return r; throw new Error("Price_Projection: no Year 1"); })();
  const peers = table(C, C.findRow("Company"));
  const statsStart = C.findRow("75th percentile");
  const header = C.findRow("Company");
  const statRow = (r: number) => { const row: Row = { label: str(C.at("B", r)) }; for (let c = colToNum("H"); c <= C.maxCol; c++) { const h = str(C.at(c, header)); const v = C.at(c, r); if (h && v != null) row[h] = v; } return row; };
  const thesis = (() => {
    const bull: { point: string; metric: Cell }[] = [], bear: typeof bull = [];
    let mode: "bull" | "bear" | null = null;
    for (let r = A.findRow("Thesis", "J"); r <= A.maxRow; r++) {
      const j = str(A.at("J", r));
      if (j === "Bull case") { mode = "bull"; continue; }
      if (j === "Bear case") { mode = "bear"; continue; }
      if (!j) { if (mode === "bear") break; continue; }
      if (mode) (mode === "bull" ? bull : bear).push({ point: j, metric: A.at("K", r) });
    }
    return { bull, bear };
  })();
  const events: { label: string; date: string | null; price: Cell }[] = [];
  for (let r = A.findRow("Chart events") + 1; r <= A.maxRow; r++) { const d = A.at("C", r); if (d == null) break; events.push({ label: str(A.at("B", r)), date: excelDate(d), price: A.at("D", r) }); }
  const prices: [string, number][] = [];
  const ph = A.findRow("Date", "B", A.findRow("Daily price table (from Inputs)"));
  for (let r = ph + 1; r <= A.maxRow; r++) { const d = A.at("B", r), c = A.at("C", r); if (typeof d === "number" && typeof c === "number") prices.push([excelDate(d)!, c]); }

  return {
    layout: "public" as const,
    profile: { company: str(kv(I, "Company", "E")), ticker, exchange: str(kv(I, "Exchange", "E")), currency: str(kv(I, "Currency", "E")),
      units: str(kv(I, "Units", "E")), basis: str(kv(I, "Accounting basis", "E")), fiscal_year_end: str(kv(I, "Fiscal year end (month)", "E")),
      valuation_date: excelDate(kv(I, "Valuation date", "E")) },
    cover: cover(wb),
    scenario_definitions: ["Bear case", "Base case", "Bull case"].map((l) => ({ case: str(kv(I, l, "E")), definition: str(kv(I, l, "F")) })),
    takeaways: [1, 2, 3].map((n) => str(kv(I, `Takeaway ${n}`, "E"))).filter(Boolean),
    summary: { tiles: tiles(S, "Value today (base DCF)"), key_figures: table(S, S.findRow("Key figures"), { lastCol: "J" }),
      valuation: table(S, S.findRow("Valuation"), { lastCol: "F" }), master_check: kv(S, "Master check", "E") === true },
    historicals: table(wb.sheet("Historicals"), wb.sheet("Historicals").findRow("Line item"), { untilEnd: true, lastCol: "P" }),
    forecast: splitCases(str(wb.sheet("Forecast").get("E3")), table(wb.sheet("Forecast"), unitHeader(wb.sheet("Forecast")), { untilEnd: true })),
    wacc: table(wb.sheet("WACC"), wb.sheet("WACC").findRow("Component")),
    dcf: {
      case_shown: str(kv(D, "Case shown", "D")),
      stub: pairs(D, findStarts(D, "Stub period") + 1),
      flows: table(D, flowsHeader),
      terms: pairs(D, flowsEnd + 1),
      bridge: table(D, D.findRow("Equity bridge"), { lastCol: "E" }),
      cross_checks: pairs(D, D.findRow("Cross-checks") + 1),
      scenarios: table(D, D.findRow("Per share"), { lastCol: "G" }),
    },
    comps: {
      peers,
      stats: [statsStart, statsStart + 1, statsStart + 2].map(statRow),
      company: { enterprise_value: kv(C, "Enterprise value", "G"), ntm_revenue: kv(C, "NTM revenue (consensus)", "G"), ntm_ebitda: kv(C, "NTM EBITDA (consensus)", "G"),
        ntm_eps: kv(C, "NTM EPS (consensus)", "G"), multiples: statRow(C.findRow(`${ticker} multiples`)) },
      implied: table(C, C.findRow("Peer statistic"), { lastCol: "M" }),
    },
    football_field: table(wb.sheet("Football_Field"), wb.sheet("Football_Field").findRow("Method")),
    sensitivities: sensitivities(wb.sheet("Sensitivities")),
    price_projection: {
      horizons: table(P, priceHeader, { firstCol: "C", lastCol: "H" }),
      volatility: kv(P, "Annualised volatility", "D"),
      cost_of_equity: kv(P, "Cost of equity", "D"),
      dividend_per_share: kv(P, "Dividend per share", "D"),
      scenario_weights: { Bear: kv(I, "Scenario weight: bear", "E"), Base: kv(I, "Scenario weight: base", "E"), Bull: kv(I, "Scenario weight: bull", "E") },
      method_weights: { multiple: kv(I, "Method weight: multiple", "E"), dcf_roll: kv(I, "Method weight: DCF roll", "E"), statistical: kv(I, "Method weight: statistical", "E") },
      path: table(P, P.findRow("Scenario"), { lastCol: "H" }),
      output: table(P, P.findRow("Horizon / method"), { lastCol: "I" }),
      chart: table(P, P.findRow("Date"), { lastCol: "H" }).map((r): Row => ({ ...r, label: excelDate(Number(r.label)) ?? r.label })),
    },
    stock: {
      stats: Object.fromEntries(["Current price", "52-week high (close)", "52-week low (close)", "Position in 52-week range", "Volatility (annualised, 12M)",
        "Beta vs Index 1 (daily, 12M)", "Beta (data provider)", "Maximum drawdown (12M)", "Current drawdown from high"].map((l) => [l, kv(A, l)])),
      returns: table(A, A.findRow("Return"), { lastCol: "H" }),
      index_note: str(A.at("B", findStarts(A, "Index 1 ="))),
      analysts: { buy: kv(A, "Analysts (buy / hold / sell)", "K", "J"), hold: kv(A, "Analysts (buy / hold / sell)", "L", "J"), sell: kv(A, "Analysts (buy / hold / sell)", "M", "J"),
        consensus: kv(A, "Consensus rating", "K", "J") },
      targets: { low: kv(A, "Street", "K", "J"), median: kv(A, "Street", "L", "J"), high: kv(A, "Street", "M", "J"), median_vs_price: kv(A, "Street", "N", "J") },
      consensus_vs_model: table(A, A.findRow("Consensus vs model", "J"), { labelCol: "J", lastCol: "N" }),
      short_interest: kv(A, "Short interest (% float)", "K", "J"), days_to_cover: kv(A, "Days to cover", "K", "J"),
      valuation_vs_history: table(A, A.findRow("Multiple"), { lastCol: "G" }),
      catalysts: table(A, A.findRow("Event", "J"), { labelCol: "J", lastCol: "L" }).map((r) => ({ event: r.label, date: excelDate(r.Date as Cell), days: r.Days ?? null })),
      thesis,
      events,
      prices,
    },
    checks: checks(wb),
    inputs: inputs(I),
    sources: sources(wb),
  };
}

export function extractPrivate(wb: Workbook) {
  const I = wb.sheet("Inputs"), S = wb.sheet("Summary");
  const sheetTable = (name: string, header: string) => table(wb.sheet(name), wb.sheet(name).findRow(header), { untilEnd: true });
  return {
    layout: "private" as const,
    profile: { company: str(kv(I, "Company", "E")), ticker: null, currency: str(kv(I, "Currency", "E")), units: str(kv(I, "Units", "E")),
      basis: str(kv(I, "Basis", "E")), period: str(kv(I, "Period valued", "E")), valuation_date: excelDate(kv(I, "Valuation date", "E")) },
    cover: cover(wb),
    takeaways: [1, 2, 3].map((n) => str(kv(I, `Takeaway ${n}`, "E"))).filter(Boolean),
    risks: [1, 2, 3, 4, 5].filter((n) => I.hasRow(`Risk ${n}`)).map((n) => str(kv(I, `Risk ${n}`, "E"))),
    summary: { tiles: tiles(S, "Equity value (mid)"), key_figures: table(S, S.findRow("Key figures"), { lastCol: "H" }),
      equity_value: table(S, S.findRow("Equity value"), { lastCol: "H" }), revenue_methods: table(S, S.findRow("Revenue methods"), { lastCol: "F" }),
      master_check: kv(S, "Master check", "E") === true },
    revenue: sheetTable("Revenue", "000 (home currency)"),
    income_statement: sheetTable("Income_Stmt", "000 (home currency)"),
    comps: sheetTable("Comps", "000 (home currency)"),
    precedents: sheetTable("Precedents", "000 (home currency)"),
    valuation: sheetTable("Valuation", "000 (home currency)"),
    football_field: table(wb.sheet("Football_Field"), wb.sheet("Football_Field").findRow("Method")),
    sensitivities: sensitivities(wb.sheet("Sensitivities")),
    seasonality: table(wb.sheet("Seasonality"), wb.sheet("Seasonality").findRow("Month")),
    checks: checks(wb),
    inputs: inputs(I),
    sources: sources(wb),
  };
}

export type PublicModel = ReturnType<typeof extractPublic>;
export type PrivateModel = ReturnType<typeof extractPrivate>;
export type Model = PublicModel | PrivateModel;

export function extract(file: string): Model {
  const wb = new Workbook(file);
  return wb.has("Stock_Analysis") ? extractPublic(wb) : extractPrivate(wb);
}
