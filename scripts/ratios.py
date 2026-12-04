"""Recalculate every ratio in the credit memos from the raw figures in data/*.json.

Plain English: nothing on the website is typed by hand. This module takes the raw,
sourced numbers and computes each ratio with a written-out formula. The same formula
(in LaTeX) is shown on the page via KaTeX, so a reader sees exactly what was computed.
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TICKERS = ["are", "gva", "strl", "cni", "nvda"]

# Standard surety adjustments (the same ones /fa-fill applies)
HAIRCUT_RECEIVABLES = 0.10
HAIRCUT_INVENTORY = 0.50


def load(ticker):
    return json.load(open(os.path.join(ROOT, "data", f"{ticker}.json")))


def v(d, item, y):
    """Value of a raw item for a fiscal year end, or None if not reported."""
    x = d["items"].get(item, {}).get(y)
    return None if x is None else x["value"]


def div(a, b):
    return None if a is None or b in (None, 0) else a / b


def compute(d):
    """Return {year: {metric: value}} plus notes on any substitutions made."""
    out, notes = {}, set()
    for y in d["fiscal_year_ends"]:
        g = lambda k: v(d, k, y)
        r = {}
        # --- derived raw values
        tl = g("total_liabilities")
        if tl is None and g("liabilities_and_equity") is not None and g("equity_incl_nci") is not None:
            tl = g("liabilities_and_equity") - g("equity_incl_nci")
            notes.add("Total liabilities derived as total liabilities & equity minus total equity (incl. NCI); "
                      "the company does not report a total-liabilities line.")
        debt = sum(x for x in [g("debt_current"), g("debt_noncurrent"), g("bank_indebtedness")] if x is not None)
        interest = g("interest_expense")
        if interest is None and g("interest_paid") is not None:
            interest = g("interest_paid")
            notes.add("Interest expense is not tagged in standard XBRL; cash interest paid is used for coverage.")
        ebitda = None if g("operating_income") is None or g("da") is None else g("operating_income") + g("da")
        r["total_liabilities"] = tl
        r["total_debt"] = debt
        r["ebitda"] = ebitda
        # --- liquidity
        r["working_capital"] = None if g("current_assets") is None else g("current_assets") - g("current_liabilities")
        r["current_ratio"] = div(g("current_assets"), g("current_liabilities"))
        quick_num = None if g("cash") is None else g("cash") + (g("receivables") or 0)
        r["quick_ratio"] = div(quick_num, g("current_liabilities"))
        # --- leverage
        r["debt_to_equity"] = div(debt, g("equity"))
        r["liabilities_to_equity"] = div(tl, g("equity"))
        r["debt_to_ebitda"] = div(debt, ebitda)
        r["interest_coverage"] = div(g("operating_income"), interest)
        # --- profitability
        r["gross_margin"] = div(g("gross_profit"), g("revenue"))
        r["operating_margin"] = div(g("operating_income"), g("revenue"))
        r["net_margin"] = div(g("net_income"), g("revenue"))
        r["roe"] = div(g("net_income"), g("equity"))
        r["cfo_to_net_income"] = div(g("cfo"), g("net_income")) if (g("net_income") or 0) > 0 else None
        # --- surety-specific
        r["backlog_to_revenue"] = div(g("rpo"), g("revenue"))
        r["wc_to_revenue"] = div(r["working_capital"], g("revenue"))
        # --- adjusted tangible net worth (step by step)
        steps = [("Shareholders' equity (book)", g("equity"))]
        for label, item, pct in [("Less: goodwill", "goodwill", 1.0),
                                 ("Less: intangible assets", "intangibles", 1.0),
                                 ("Less: deferred tax assets", "deferred_tax_assets", 1.0),
                                 ("Less: related-party receivables", "related_party_receivables", 1.0),
                                 ("Less: 10% of receivables", "receivables", HAIRCUT_RECEIVABLES),
                                 ("Less: 50% of inventory", "inventory", HAIRCUT_INVENTORY)]:
            raw = g(item)
            if raw is None:
                notes.add(f"{label.replace('Less: ', '').capitalize()} not reported as a separate line; deduction taken as 0.")
            steps.append((label, None if raw is None else -raw * pct))
        r["atnw_steps"] = steps
        r["atnw"] = None if g("equity") is None else sum(s[1] or 0 for s in steps)
        r["atnw_to_total_liabilities"] = div(r["atnw"], tl)
        out[y] = r
    return out, sorted(notes)


# KaTeX formulas shown on the site, keyed by metric
FORMULAS = {
    "current_ratio": r"\text{Current ratio}=\dfrac{\text{Current assets}}{\text{Current liabilities}}",
    "quick_ratio": r"\text{Quick ratio}=\dfrac{\text{Cash}+\text{Receivables}}{\text{Current liabilities}}",
    "working_capital": r"\text{Working capital}=\text{Current assets}-\text{Current liabilities}",
    "debt_to_equity": r"\text{Debt/Equity}=\dfrac{\text{Current debt}+\text{Long-term debt}\,(+\text{bank indebtedness})}{\text{Shareholders' equity}}",
    "liabilities_to_equity": r"\text{Liabilities/Equity}=\dfrac{\text{Total liabilities}}{\text{Shareholders' equity}}",
    "debt_to_ebitda": r"\text{Debt/EBITDA}=\dfrac{\text{Total debt}}{\text{Operating income}+\text{D\&A}}",
    "interest_coverage": r"\text{Interest coverage}=\dfrac{\text{Operating income (EBIT)}}{\text{Interest expense}}",
    "gross_margin": r"\text{Gross margin}=\dfrac{\text{Gross profit}}{\text{Revenue}}",
    "operating_margin": r"\text{Operating margin}=\dfrac{\text{Operating income}}{\text{Revenue}}",
    "net_margin": r"\text{Net margin}=\dfrac{\text{Net income}}{\text{Revenue}}",
    "roe": r"\text{ROE}=\dfrac{\text{Net income}}{\text{Year-end shareholders' equity}}",
    "backlog_to_revenue": r"\text{Backlog cover}=\dfrac{\text{Backlog (RPO)}}{\text{Annual revenue}}",
    "wc_to_revenue": r"\text{WC/Revenue}=\dfrac{\text{Working capital}}{\text{Revenue}}",
    "atnw": r"\text{ATNW}=E-GW-INT-DTA-RP-0.10\,AR-0.50\,INV",
    "atnw_to_total_liabilities": r"\text{ATNW/TL}=\dfrac{\text{ATNW}}{\text{Total liabilities}}",
}

if __name__ == "__main__":
    for t in TICKERS:
        d = load(t)
        res, notes = compute(d)
        print("==", t.upper(), d["currency"])
        for k in ["current_ratio", "quick_ratio", "working_capital", "debt_to_equity", "liabilities_to_equity",
                  "debt_to_ebitda", "interest_coverage", "gross_margin", "operating_margin", "net_margin", "roe",
                  "backlog_to_revenue", "atnw", "atnw_to_total_liabilities"]:
            print(f"  {k:26s}", ["n/a" if res[y][k] is None else round(res[y][k], 3) for y in d["fiscal_year_ends"]])
        for n in notes:
            print("   note:", n)
