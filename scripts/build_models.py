"""Build integrated 3-statement + DCF Excel models for Granite (GVA) and Sterling (STRL).

Plain English: historical numbers come straight from data/*.json (SEC 10-K XBRL) and are
typed in BLUE with their source. Everything else is a live Excel formula in BLACK
(GREEN when it pulls from another tab). Run:
    python3 scripts/build_models.py && python3 scripts/audit_models.py
"""
import json, os
from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter as L

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "models")
BLUE, BLACK, GREEN = "0000FF", "000000", "008000"
NAVY, BRASS, PAPER = "0E1A2B", "9A7541", "F7F4EE"
F = "Arial"
H15 = "https://www.federalreserve.gov/releases/h15/"
BIGDATA = "https://bigdata.com"

# Extra 10-K XBRL values (USD) not stored in data/*.json; from the same FY2025 10-K filings.
EXTRA = {
    "gva": {"tax": [30.267, 55.749, 68.476], "ni_total": [29.587, 140.443, 220.351],
            "dividends": [22.811, 22.813, 22.719], "buybacks": [4.124, 50.631, 48.208],
            "price": 130.47, "price_date": "2026-12-03"},
    "strl": {"tax": [47.770, 87.360, 98.752], "ni_total": [142.845, 270.918, 309.725],
             "dividends": [0, 0, 0], "buybacks": [0, 70.596, 74.200],
             "price": 325.08, "price_date": "2026-12-03"},
}
# Author assumptions (clearly labelled as judgement, with the reasoning)
ASSUME = {
    "gva": {"growth": [0.08, 0.07, 0.06, 0.05, 0.04], "ebit_margin": 0.065, "da_pct": 0.037, "capex_pct": 0.035,
            "beta": 1.20, "erp": 0.050, "g": 0.025,
            "why_growth": "CAP (backlog) of $7.0B at FY2025 was up from $5.3B; FY2025 revenue grew 10.4%. Growth is tapered toward GDP-like rates.",
            "why_margin": "FY2025 operating margin was 6.4% after rising each year; held roughly flat."},
    "strl": {"growth": [0.15, 0.12, 0.10, 0.08, 0.06], "ebit_margin": 0.160, "da_pct": 0.031, "capex_pct": 0.031,
             "beta": 1.40, "erp": 0.050, "g": 0.025,
             "why_growth": "Backlog of $3.01B was up from $1.69B (+78%), and the CEC acquisition (Sept 2025) adds a full year in 2026. Growth fades to 6%.",
             "why_margin": "FY2025 operating margin was 16.3%; held slightly below to allow for mix normalisation."},
}

thin = Side(style="thin", color="D9D2C3")


def st(c, color=BLACK, bold=False, fmt=None, fill=None, italic=False, size=10, align=None):
    c.font = Font(name=F, color=color, bold=bold, italic=italic, size=size)
    if fmt:
        c.number_format = fmt
    if fill:
        c.fill = PatternFill("solid", fgColor=fill)
    if align:
        c.alignment = Alignment(horizontal=align, vertical="center", wrap_text=align == "wrap")


M = '#,##0.0;(#,##0.0);"-"'
P = '0.0%;(0.0%);"-"'
X = '0.00"x"'
D = '$#,##0.00'


def header(ws, row, labels, start_col=2):
    for i, lab in enumerate(labels):
        c = ws.cell(row, start_col + i, lab)
        st(c, "FFFFFF", True, fill=NAVY, align="center")


def title(ws, text, sub):
    ws["A1"] = text; st(ws["A1"], NAVY, True, size=14)
    ws["A2"] = sub; st(ws["A2"], "5E6675", italic=True)
    ws.sheet_view.showGridLines = False
    ws.column_dimensions["A"].width = 46


def build(t):
    d = json.load(open(os.path.join(ROOT, "data", f"{t}.json")))
    ex, a = EXTRA[t], ASSUME[t]
    ys = d["fiscal_year_ends"]
    it = d["items"]
    wb = Workbook()

    # ------------------------------------------------------------------ Cover
    cv = wb.active; cv.title = "Cover"
    title(cv, f"{d['name']} ({t.upper()}): 3-statement model & DCF", "USD millions unless stated. Built from the FY2025 Form 10-K (SEC EDGAR).")
    rows = [("Legend", ""), ("Blue text", "Hard-coded input (historical figure from a filing, or a stated assumption)"),
            ("Black text", "Formula on the same tab"), ("Green text", "Formula linking to another tab"),
            ("Yellow fill", "Key judgement assumption: change these to run scenarios"),
            ("", ""), ("Tabs", ""), ("Assumptions", "Every driver, with its source or labelled as author assumption"),
            ("Historical", "FY2023-FY2025 condensed statements from 10-K XBRL; source link per line"),
            ("Model", "Integrated income statement, balance sheet and cash flow, FY2026E-FY2030E"),
            ("DCF", "Unlevered free cash flow, WACC, terminal value, sensitivity table"),
            ("Checks", "Balance sheet balances; cash ties; must all show 0.000")]
    for i, (k, v) in enumerate(rows, start=4):
        cv.cell(i, 1, k); cv.cell(i, 2, v)
        st(cv.cell(i, 1), NAVY, bold=k in ("Legend", "Tabs")); st(cv.cell(i, 2))
    st(cv["A5"], BLUE); st(cv["A6"], BLACK); st(cv["A7"], GREEN); st(cv["A8"], fill="FFFF00")
    cv.column_dimensions["B"].width = 90
    cv["A18"] = "Implied value per share (base case)"; st(cv["A18"], NAVY, True)
    cv["B18"] = "=DCF!C33"; st(cv["B18"], GREEN, True, D, align="left")
    cv["A19"] = "Share price used"; cv["B19"] = "=DCF!C34"; st(cv["A19"]); st(cv["B19"], GREEN, fmt=D, align="left")
    cv["A20"] = "Upside / (downside)"; cv["B20"] = "=DCF!C35"; st(cv["A20"]); st(cv["B20"], GREEN, fmt=P, align="left")
    cv["A22"] = "Educational model built from public filings only. Not investment advice."; st(cv["A22"], "5E6675", italic=True)

    # ------------------------------------------------------------------ Historical
    hs = wb.create_sheet("Historical")
    title(hs, "Historical financials (condensed)", "Blue = value from the 10-K XBRL feed; hover a cell for the XBRL tag. Column F = source filing.")
    header(hs, 4, ["FY" + y[:4] for y in ys] + ["Source"])
    hs.column_dimensions["F"].width = 70
    for col in "BCD":
        hs.column_dimensions[col].width = 13
    H = {}  # name -> row
    r = 5

    def hin(name, label, item=None, vals=None, src=None, note=None):
        nonlocal r
        hs.cell(r, 1, label); st(hs.cell(r, 1))
        for j, y in enumerate(ys):
            c = hs.cell(r, 2 + j)
            if vals is not None:
                c.value = vals[j]
            else:
                x = it.get(item, {}).get(y)
                c.value = 0 if x is None else x["value"]
                if x is not None:
                    c.comment = Comment(f"XBRL {x['tag']} · {x['form']} filed {x['filed']}", "Career Hub")
                else:
                    c.comment = Comment("Not reported as a separate tagged line in the 10-K; set to 0.", "Career Hub")
            st(c, BLUE, fmt=M)
        last = it.get(item, {}).get(ys[-1]) if item else None
        s = src or (last["source"] if last else "")
        hs.cell(r, 6, s); st(hs.cell(r, 6), "5E6675", size=8)
        if s.startswith("http"):
            hs.cell(r, 6).hyperlink = s
        if note:
            hs.cell(r, 7, note); st(hs.cell(r, 7), "5E6675", italic=True, size=8)
        H[name] = r; r += 1

    def hf(name, label, fn, fmt=M, bold=False):
        nonlocal r
        hs.cell(r, 1, label); st(hs.cell(r, 1), bold=bold)
        for j in range(3):
            col = L(2 + j)
            c = hs.cell(r, 2 + j, "=" + fn(col)); st(c, BLACK, bold, fmt)
        H[name] = r; r += 1

    def sec(label):
        nonlocal r
        r += 1; hs.cell(r, 1, label); st(hs.cell(r, 1), BRASS, True); r += 1

    k10 = it["revenue"][ys[-1]]["source"]
    sec("Income statement")
    hin("rev", "Revenue", "revenue")
    hin("gp", "Gross profit", "gross_profit")
    hin("ebit", "Operating income (EBIT)", "operating_income")
    hin("da", "Depreciation, depletion & amortization", "da")
    if t == "strl":
        hin("int", "Interest (cash interest paid, proxy)", "interest_paid", note="Interest expense is not in standard XBRL tags; cash interest paid used.")
    else:
        hin("int", "Interest expense", "interest_expense")
    hin("tax", "Income tax expense", vals=ex["tax"], src=k10, note="XBRL IncomeTaxExpenseBenefit")
    hin("ni", "Net income incl. non-controlling interests", vals=ex["ni_total"], src=k10, note="XBRL ProfitLoss")
    hf("pretax", "Pre-tax income (NI + tax)", lambda c: f"{c}{H['ni']}+{c}{H['tax']}")
    hf("etr", "Effective tax rate", lambda c: f"IF({c}{H['pretax']}=0,0,{c}{H['tax']}/{c}{H['pretax']})", P)
    hf("ebit_m", "EBIT margin", lambda c: f"{c}{H['ebit']}/{c}{H['rev']}", P)
    sec("Balance sheet")
    hin("cash", "Cash & cash equivalents", "cash")
    hin("ar", "Receivables", "receivables")
    hin("ca_k", "Contract assets", "contract_assets")
    hin("cur_a", "Total current assets", "current_assets")
    hf("oca", "Other current assets (derived)", lambda c: f"{c}{H['cur_a']}-{c}{H['cash']}-{c}{H['ar']}-{c}{H['ca_k']}")
    hin("gw", "Goodwill", "goodwill")
    hin("intang", "Intangible assets", "intangibles")
    hin("ta", "Total assets", "total_assets")
    hf("ppe", "PP&E and other non-current assets (derived)", lambda c: f"{c}{H['ta']}-{c}{H['cur_a']}-{c}{H['gw']}-{c}{H['intang']}")
    hin("cur_l", "Total current liabilities", "current_liabilities")
    hin("debt_c", "Current portion of debt", "debt_current")
    hin("cl_k", "Contract liabilities", "contract_liabilities")
    hf("ocl", "Other current operating liabilities (derived)", lambda c: f"{c}{H['cur_l']}-{c}{H['debt_c']}-{c}{H['cl_k']}")
    hin("debt_n", "Long-term debt", "debt_noncurrent")
    hin("eq", "Total equity incl. non-controlling interests", "equity_incl_nci")
    hf("tl", "Total liabilities (derived: assets - equity)", lambda c: f"{c}{H['ta']}-{c}{H['eq']}")
    hf("oncl", "Other non-current liabilities (derived)", lambda c: f"{c}{H['tl']}-{c}{H['cur_l']}-{c}{H['debt_n']}")
    hf("debt", "Total debt", lambda c: f"{c}{H['debt_c']}+{c}{H['debt_n']}", bold=True)
    sec("Cash flow & shareholder returns")
    hin("cfo", "Cash from operations", "cfo")
    hin("capex", "Capital expenditure", "capex")
    hin("div", "Dividends paid", vals=ex["dividends"], src=k10, note="XBRL PaymentsOfDividendsCommonStock (0 = none paid)")
    hin("bb", "Share repurchases", vals=ex["buybacks"], src=k10, note="XBRL PaymentsForRepurchaseOfCommonStock")
    hf("payout", "Distributions % of net income", lambda c: f"IF({c}{H['ni']}<=0,0,({c}{H['div']}+{c}{H['bb']})/{c}{H['ni']})", P)
    hin("shares", "Shares outstanding (millions)", vals=[it["shares_outstanding"][y]["value"] / 1e6 for y in ys],
        src=it["shares_outstanding"][ys[-1]]["source"], note="XBRL CommonStockSharesOutstanding")
    hs.freeze_panes = "B5"

    # ------------------------------------------------------------------ Assumptions
    asn = wb.create_sheet("Assumptions", 1)
    title(asn, "Assumptions", "Blue = input. Yellow = key judgement. Black/green = linked to historical actuals (held at FY2025 level).")
    asn.column_dimensions["B"].width = 4; asn.column_dimensions["C"].width = 12; asn.column_dimensions["D"].width = 95
    header(asn, 4, ["", "Value", "Source / rationale"])
    A = {}
    rows = [
        ("g1", "Revenue growth FY2026E", a["growth"][0], P, True, "Author assumption. " + a["why_growth"]),
        ("g2", "Revenue growth FY2027E", a["growth"][1], P, True, "Author assumption (fade)."),
        ("g3", "Revenue growth FY2028E", a["growth"][2], P, True, "Author assumption (fade)."),
        ("g4", "Revenue growth FY2029E", a["growth"][3], P, True, "Author assumption (fade)."),
        ("g5", "Revenue growth FY2030E", a["growth"][4], P, True, "Author assumption (fade)."),
        ("ebit_m", "EBIT margin", a["ebit_margin"], P, True, "Author assumption. " + a["why_margin"]),
        ("da", "D&A % of revenue", a["da_pct"], P, False, "Author assumption, close to FY2025 actual (see Historical)."),
        ("capex", "Capex % of revenue", a["capex_pct"], P, False, "Author assumption, close to FY2025 actual (see Historical)."),
        ("tax", "Tax rate", f"=Historical!D{H['etr']}", P, False, "Linked: FY2025 effective tax rate (tax / pre-tax income), 10-K."),
        ("ar", "Receivables % of revenue", f"=Historical!D{H['ar']}/Historical!D{H['rev']}", P, False, "Linked: held at FY2025 level."),
        ("cak", "Contract assets % of revenue", f"=Historical!D{H['ca_k']}/Historical!D{H['rev']}", P, False, "Linked: held at FY2025 level."),
        ("oca", "Other current assets % of revenue", f"=Historical!D{H['oca']}/Historical!D{H['rev']}", P, False, "Linked: held at FY2025 level."),
        ("clk", "Contract liabilities % of revenue", f"=Historical!D{H['cl_k']}/Historical!D{H['rev']}", P, False, "Linked: held at FY2025 level."),
        ("ocl", "Other current op. liabilities % of revenue", f"=Historical!D{H['ocl']}/Historical!D{H['rev']}", P, False, "Linked: held at FY2025 level."),
        ("kd", "Pre-tax cost of debt", f"=Historical!D{H['int']}/AVERAGE(Historical!C{H['debt']}:D{H['debt']})", P, False, "Linked: FY2025 interest / average total debt (10-K)."),
        ("net_borrow", "Net new borrowing per year", 0, M, False, "Author assumption: debt held flat (maturities assumed refinanced)."),
        ("payout", "Distributions (dividends + buybacks) % of NI", f"=Historical!D{H['payout']}", P, False, "Linked: FY2025 actual from the 10-K cash flow statement."),
        ("rf", "Risk-free rate (10-yr U.S. Treasury)", 0.0507, P, False, f"Federal Reserve H.15, 10-year constant maturity, Dec 2, 2026 (release dated Dec 3, 2026): {H15}"),
        ("erp", "Equity risk premium", a["erp"], P, True, "Author assumption (a common practitioner range is 4-6%)."),
        ("beta", "Equity beta", a["beta"], '0.00', True, "Author assumption (not sourced). Cyclical contractor, above-market sensitivity."),
        ("price", "Share price (USD)", ex["price"], D, False, f"Previous close on {ex['price_date']}, Bigdata.com quote ({BIGDATA})."),
        ("g", "Terminal growth rate", a["g"], P, True, "Author assumption: long-run nominal growth, below the risk-free rate."),
        ("step_w", "Sensitivity step: WACC", 0.01, P, False, "Table layout input."),
        ("step_g", "Sensitivity step: terminal growth", 0.005, P, False, "Table layout input."),
    ]
    for i, (k, lab, val, fmt, key, src) in enumerate(rows, start=5):
        asn.cell(i, 1, lab); st(asn.cell(i, 1))
        c = asn.cell(i, 3, val)
        is_link = isinstance(val, str) and val.startswith("=")
        st(c, GREEN if is_link else BLUE, fmt=fmt, fill="FFFF00" if key else None)
        asn.cell(i, 4, src); st(asn.cell(i, 4), "5E6675", size=9)
        A[k] = f"Assumptions!$C${i}"

    # ------------------------------------------------------------------ Model
    m = wb.create_sheet("Model")
    title(m, "Integrated three-statement model", "FY2025A links to Historical (green). Projections are formulas driven by Assumptions.")
    cols = ["FY2025A", "FY2026E", "FY2027E", "FY2028E", "FY2029E", "FY2030E"]
    header(m, 4, cols)
    for j in range(6):
        m.column_dimensions[L(2 + j)].width = 12
    R_ = {}
    r = 5

    def mrow(name, label, base, proj, fmt=M, bold=False, top=False):
        """base: formula for FY2025A (col B) or None; proj(col, prev_col, j) -> formula."""
        nonlocal r
        R_[name] = r
        m.cell(r, 1, label); st(m.cell(r, 1), bold=bold)
        if base is not None:
            c = m.cell(r, 2, "=" + base); st(c, GREEN if "!" in base else BLACK, bold, fmt)
        for j in range(1, 6):
            col, prev = L(2 + j), L(1 + j)
            fml = "=" + proj(col, prev, j)
            c = m.cell(r, 2 + j, fml); st(c, GREEN if "!" in fml else BLACK, bold, fmt)
            if top:
                c.border = Border(top=Side(style="thin", color="000000"))
        R_[name] = r; r += 1

    def msec(label):
        nonlocal r
        r += 1; m.cell(r, 1, label); st(m.cell(r, 1), BRASS, True); r += 1

    hD = lambda k: f"Historical!D{H[k]}"
    msec("Income statement")
    mrow("rev", "Revenue", hD("rev"), lambda c, p, j: f"{p}{R_['rev']}*(1+{A['g' + str(j)]})", bold=True)
    mrow("ebit", "Operating income (EBIT)", hD("ebit"), lambda c, p, j: f"{c}{R_['rev']}*{A['ebit_m']}")
    mrow("da", "D&A (inside EBIT)", hD("da"), lambda c, p, j: f"{c}{R_['rev']}*{A['da']}")
    mrow("int", "Interest expense (on opening debt)", hD("int"), lambda c, p, j: f"{p}{R_['debt']}*{A['kd']}" if False else "0")
    int_row = R_["int"]
    mrow("pretax", "Pre-tax income", hD("pretax"), lambda c, p, j: f"{c}{R_['ebit']}-{c}{int_row}")
    mrow("tax", "Income tax", hD("tax"), lambda c, p, j: f"{c}{R_['pretax']}*{A['tax']}")
    mrow("ni", "Net income", hD("ni"), lambda c, p, j: f"{c}{R_['pretax']}-{c}{R_['tax']}", bold=True, top=True)
    msec("Balance sheet")
    mrow("cash", "Cash & equivalents", hD("cash"), lambda c, p, j: "0")  # filled after CF rows exist
    cash_row = R_["cash"]
    mrow("ar", "Receivables", hD("ar"), lambda c, p, j: f"{c}{R_['rev']}*{A['ar']}")
    mrow("cak", "Contract assets", hD("ca_k"), lambda c, p, j: f"{c}{R_['rev']}*{A['cak']}")
    mrow("oca", "Other current assets", hD("oca"), lambda c, p, j: f"{c}{R_['rev']}*{A['oca']}")
    mrow("ppe", "PP&E and other non-current assets", hD("ppe"), lambda c, p, j: f"{p}{R_['ppe']}+{c}{{CAPEX}}-{c}{R_['da']}")
    ppe_row = R_["ppe"]
    mrow("gwi", "Goodwill & intangibles (held flat)", f"{hD('gw')}+{hD('intang')}", lambda c, p, j: f"{p}{R_['gwi']}")
    mrow("ta", "Total assets", None, lambda c, p, j: f"SUM({c}{cash_row}:{c}{R_['gwi']})", bold=True, top=True)
    for cc in [2]:
        m.cell(R_["ta"], cc, f"=SUM(B{cash_row}:B{R_['gwi']})"); st(m.cell(R_["ta"], cc), BLACK, True, M)
    mrow("clk", "Contract liabilities", hD("cl_k"), lambda c, p, j: f"{c}{R_['rev']}*{A['clk']}")
    mrow("ocl", "Other current operating liabilities", hD("ocl"), lambda c, p, j: f"{c}{R_['rev']}*{A['ocl']}")
    mrow("debt", "Total debt", hD("debt"), lambda c, p, j: f"{p}{R_['debt']}+{A['net_borrow']}")
    mrow("oncl", "Other non-current liabilities (held flat)", hD("oncl"), lambda c, p, j: f"{p}{R_['oncl']}")
    mrow("tl", "Total liabilities", None, lambda c, p, j: f"SUM({c}{R_['clk']}:{c}{R_['oncl']})", bold=True, top=True)
    m.cell(R_["tl"], 2, f"=SUM(B{R_['clk']}:B{R_['oncl']})"); st(m.cell(R_["tl"], 2), BLACK, True, M)
    mrow("eq", "Total equity", hD("eq"), lambda c, p, j: f"{p}{R_['eq']}+{c}{R_['ni']}-{c}{{DIST}}")
    eq_row = R_["eq"]
    mrow("tle", "Total liabilities & equity", None, lambda c, p, j: f"{c}{R_['tl']}+{c}{R_['eq']}", bold=True, top=True)
    m.cell(R_["tle"], 2, f"=B{R_['tl']}+B{R_['eq']}"); st(m.cell(R_["tle"], 2), BLACK, True, M)
    msec("Cash flow statement")
    mrow("cf_ni", "Net income", None, lambda c, p, j: f"{c}{R_['ni']}")
    mrow("cf_da", "Add: D&A", None, lambda c, p, j: f"{c}{R_['da']}")
    mrow("cf_nwc", "Less: increase in net working capital", None,
         lambda c, p, j: f"-(({c}{R_['ar']}+{c}{R_['cak']}+{c}{R_['oca']}-{c}{R_['clk']}-{c}{R_['ocl']})-({p}{R_['ar']}+{p}{R_['cak']}+{p}{R_['oca']}-{p}{R_['clk']}-{p}{R_['ocl']}))")
    mrow("cfo", "Cash from operations", None, lambda c, p, j: f"SUM({c}{R_['cf_ni']}:{c}{R_['cf_nwc']})", bold=True, top=True)
    mrow("capex", "Capital expenditure", None, lambda c, p, j: f"-{c}{R_['rev']}*{A['capex']}")
    mrow("borrow", "Net borrowing", None, lambda c, p, j: f"{c}{R_['debt']}-{p}{R_['debt']}")
    mrow("dist", "Dividends & buybacks", None, lambda c, p, j: f"-MAX(0,{c}{R_['ni']})*{A['payout']}")
    mrow("chg", "Net change in cash", None, lambda c, p, j: f"{c}{R_['cfo']}+{c}{R_['capex']}+{c}{R_['borrow']}+{c}{R_['dist']}", bold=True, top=True)
    mrow("cash_end", "Ending cash (cash-flow statement)", None, lambda c, p, j: f"{p}{cash_row}+{c}{R_['chg']}", bold=True)
    # back-fill rows that needed later rows
    for j in range(1, 6):
        col, prev = L(2 + j), L(1 + j)
        m.cell(int_row, 2 + j).value = f"={prev}{R_['debt']}*{A['kd']}"
        st(m.cell(int_row, 2 + j), GREEN, fmt=M)
        m.cell(cash_row, 2 + j).value = f"={col}{R_['cash_end']}"
        m.cell(ppe_row, 2 + j).value = f"={prev}{ppe_row}-{col}{R_['capex']}-{col}{R_['da']}"
        m.cell(eq_row, 2 + j).value = f"={prev}{eq_row}+{col}{R_['ni']}+{col}{R_['dist']}"
    m.freeze_panes = "B5"

    # ------------------------------------------------------------------ DCF
    dc = wb.create_sheet("DCF")
    title(dc, "Discounted cash flow (unlevered, end-of-year)", "UFCF = EBIT x (1 - tax) + D&A - capex - increase in NWC")
    header(dc, 4, ["", "FY2026E", "FY2027E", "FY2028E", "FY2029E", "FY2030E"])
    for j in range(6):
        dc.column_dimensions[L(2 + j)].width = 12
    dc.column_dimensions["B"].width = 4
    lines = [("EBIT", lambda c: f"Model!{c}{R_['ebit']}"),
             ("Less: taxes on EBIT", lambda c: f"-Model!{c}{R_['ebit']}*{A['tax']}"),
             ("Add: D&A", lambda c: f"Model!{c}{R_['da']}"),
             ("Less: capex", lambda c: f"Model!{c}{R_['capex']}"),
             ("Less: increase in NWC", lambda c: f"Model!{c}{R_['cf_nwc']}")]
    for i, (lab, fn) in enumerate(lines, start=5):
        dc.cell(i, 1, lab); st(dc.cell(i, 1))
        for j in range(5):
            c = dc.cell(i, 3 + j, "=" + fn(L(3 + j))); st(c, GREEN, fmt=M)
    dc.cell(10, 1, "Unlevered free cash flow"); st(dc.cell(10, 1), bold=True)
    for j in range(5):
        col = L(3 + j); c = dc.cell(10, 3 + j, f"=SUM({col}5:{col}9)"); st(c, BLACK, True, M)
        c.border = Border(top=Side(style="thin", color="000000"))
    dc.cell(11, 1, "Period (years from FY2025 year-end)"); st(dc.cell(11, 1))
    for j in range(5):  # period index: a labelled input row (end-of-year discounting)
        c = dc.cell(11, 3 + j, j + 1); st(c, BLUE, fmt="0")
    dc.cell(12, 1, "Discount factor"); st(dc.cell(12, 1))
    for j in range(5):
        col = L(3 + j); c = dc.cell(12, 3 + j, f"=1/(1+$C$22)^{col}11"); st(c, fmt="0.000")
    dc.cell(13, 1, "PV of UFCF"); st(dc.cell(13, 1))
    for j in range(5):
        col = L(3 + j); c = dc.cell(13, 3 + j, f"={col}10*{col}12"); st(c, fmt=M)
    # WACC block
    w = [(15, "Cost of equity = rf + beta x ERP", f"={A['rf']}+{A['beta']}*{A['erp']}", P),
         (16, "After-tax cost of debt", f"={A['kd']}*(1-{A['tax']})", P),
         (17, "Market value of equity", f"={A['price']}*Historical!D{H['shares']}", M),
         (18, "Book value of debt (FY2025)", f"=Historical!D{H['debt']}", M),
         (19, "Equity weight", "=C17/(C17+C18)", P),
         (20, "Debt weight", "=C18/(C17+C18)", P),
         (22, "WACC", "=C19*C15+C20*C16", P),
         (24, "Sum of PV of UFCF", "=SUM(C13:G13)", M),
         (25, "Terminal value (Gordon growth, FY2030)", f"=G10*(1+{A['g']})/(C22-{A['g']})", M),
         (26, "PV of terminal value", "=C25*G12", M),
         (27, "Enterprise value", "=C24+C26", M),
         (28, "Less: total debt (FY2025)", f"=-Historical!D{H['debt']}", M),
         (29, "Add: cash (FY2025)", f"=Historical!D{H['cash']}", M),
         (30, "Equity value", "=SUM(C27:C29)", M),
         (31, "Shares outstanding (millions)", f"=Historical!D{H['shares']}", '#,##0.0'),
         (33, "Implied value per share (USD)", "=C30/C31", D),
         (34, "Current share price (USD)", f"={A['price']}", D),
         (35, "Upside / (downside)", "=C33/C34-1", P),
         (36, "Terminal value % of EV", "=C26/C27", P)]
    for rr, lab, fml, fmt in w:
        dc.cell(rr, 1, lab); st(dc.cell(rr, 1), bold=rr in (22, 27, 30, 33))
        c = dc.cell(rr, 3, fml); st(c, GREEN if "!" in fml else BLACK, rr in (22, 27, 30, 33), fmt)
    # Sensitivity: value per share across WACC (rows) and terminal growth (cols)
    dc.cell(38, 1, "Sensitivity: value per share (USD). Rows = WACC, columns = terminal growth"); st(dc.cell(38, 1), BRASS, True)
    # Headers are chained off the base case, one step at a time (no constants in formulas)
    gcells = {2: f"={A['g']}", 1: f"=E39-{A['step_g']}", 0: f"=D39-{A['step_g']}", 3: f"=E39+{A['step_g']}", 4: f"=F39+{A['step_g']}"}
    wcells = {2: "=$C$22", 1: f"=B42-{A['step_w']}", 0: f"=B41-{A['step_w']}", 3: f"=B42+{A['step_w']}", 4: f"=B43+{A['step_w']}"}
    for j in range(5):
        c = dc.cell(39, 3 + j, gcells[j]); st(c, GREEN, True, P, fill="EFEAE0")
    for i in range(5):
        c = dc.cell(40 + i, 2, wcells[i]); st(c, GREEN if "!" in wcells[i] else BLACK, True, P, fill="EFEAE0")
        for j in range(5):
            wc, gc = f"$B{40 + i}", f"{L(3 + j)}$39"
            fml = (f"=(SUMPRODUCT($C$10:$G$10,1/(1+{wc})^$C$11:$G$11)"
                   f"+$G$10*(1+{gc})/({wc}-{gc})/(1+{wc})^$G$11+$C$28+$C$29)/$C$31")
            c = dc.cell(40 + i, 3 + j, fml); st(c, BLACK, i == 2 and j == 2, D)
    dc.column_dimensions["B"].width = 9

    # ------------------------------------------------------------------ Checks
    ck = wb.create_sheet("Checks")
    title(ck, "Model checks (every value must be 0.000)", "If any check is not zero, the model is broken.")
    header(ck, 4, cols)
    checks = [("Balance sheet balances: assets - (liabilities + equity)", lambda c: f"ROUND(Model!{c}{R_['ta']}-Model!{c}{R_['tle']},6)"),
              ("Cash ties: balance sheet cash - cash-flow ending cash", lambda c: f"ROUND(Model!{c}{cash_row}-Model!{c}{R_['cash_end']},6)"),
              ("Historical FY2025 total assets tie to 10-K", lambda c: f"ROUND(Model!{c}{R_['ta']}-Historical!D{H['ta']},6)")]
    for i, (lab, fn) in enumerate(checks, start=5):
        ck.cell(i, 1, lab); st(ck.cell(i, 1))
        span = range(0, 1) if i == 7 else range(0 if i == 5 else 1, 6)
        for j in span:
            c = ck.cell(i, 2 + j, "=" + fn(L(2 + j))); st(c, fmt="0.000")
    ck.cell(9, 1, "Total absolute error (must be 0)"); st(ck.cell(9, 1), bold=True)
    ck.cell(9, 2, "=SUMPRODUCT(ABS(B5:G7))"); st(ck.cell(9, 2), bold=True, fmt="0.000")
    for j in range(6):
        ck.column_dimensions[L(2 + j)].width = 12
    ck.column_dimensions["A"].width = 58

    os.makedirs(OUT, exist_ok=True)
    fn = os.path.join(OUT, f"{t}-3statement-dcf.xlsx")
    wb.save(fn)
    return fn


if __name__ == "__main__":
    for t in ["gva", "strl"]:
        print("wrote", build(t))
