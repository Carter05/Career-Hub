"""Pull raw annual figures for SEC filers from the official SEC XBRL "companyfacts" API.

Plain English: the SEC stores every number in a company's audited statements in a
machine-readable form. For each line item we want, this script finds the value for each
fiscal year, picks it from the NEWEST annual filing that reports it (so restatements win),
and records the exact filing document it came from. Output: data/<ticker>.json

Run:  python3 scripts/fetch_sec.py        (needs network access to data.sec.gov)
"""
import json, os, sys, time, datetime as dt, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "CareerHub research (contact via site) admin@example.org"

COMPANIES = {
    "GVA":  {"cik": 861459,  "name": "Granite Construction Inc.", "currency": "USD", "unit": "USD",
              "forms": ["10-K"]},
    "STRL": {"cik": 874238,  "name": "Sterling Infrastructure, Inc.", "currency": "USD", "unit": "USD",
              "forms": ["10-K"]},
    "NVDA": {"cik": 1045810, "name": "NVIDIA Corporation", "currency": "USD", "unit": "USD",
              "forms": ["10-K"]},
    # CN files its audited annual statements (Exhibit 99.2 to the 40-F) as a 6-K with inline XBRL.
    "CNI":  {"cik": 16868,   "name": "Canadian National Railway Company", "currency": "CAD", "unit": "CAD",
              "forms": ["6-K"], "annual_docs_only": True},
}

# line item -> (kind, list of XBRL tags in priority order)
# kind "flow" = 12-month period item; "stock" = point-in-time balance.
ITEMS = {
    "revenue":            ("flow",  ["Revenues", "RevenueFromContractWithCustomerExcludingAssessedTax"]),
    "gross_profit":       ("flow",  ["GrossProfit"]),
    "operating_income":   ("flow",  ["OperatingIncomeLoss"]),
    "interest_expense":   ("flow",  ["InterestExpenseNonoperating", "InterestExpense", "InterestExpenseDebt"]),
    "interest_paid":      ("flow",  ["InterestPaidNet"]),
    "net_income":         ("flow",  ["NetIncomeLoss"]),
    "da":                 ("flow",  ["DepreciationDepletionAndAmortization", "DepreciationAndAmortization",
                                     "DepreciationAmortizationAndAccretionNet"]),
    "cfo":                ("flow",  ["NetCashProvidedByUsedInOperatingActivities"]),
    "capex":              ("flow",  ["PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets"]),
    "cash":               ("stock", ["CashAndCashEquivalentsAtCarryingValue"]),
    "receivables":        ("stock", ["AccountsReceivableNetCurrent", "ReceivablesNetCurrent", "ReceivablesLongTermContractsOrPrograms"]),
    "inventory":          ("stock", ["InventoryNet", "MaterialsSuppliesAndOther"]),
    "current_assets":     ("stock", ["AssetsCurrent"]),
    "total_assets":       ("stock", ["Assets"]),
    "current_liabilities":("stock", ["LiabilitiesCurrent"]),
    "total_liabilities":  ("stock", ["Liabilities"]),
    "liabilities_and_equity": ("stock", ["LiabilitiesAndStockholdersEquity"]),
    "equity":             ("stock", ["StockholdersEquity"]),
    "equity_incl_nci":    ("stock", ["StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"]),
    "goodwill":           ("stock", ["Goodwill"]),
    "intangibles":        ("stock", ["IntangibleAssetsNetExcludingGoodwill", "FiniteLivedIntangibleAssetsNet"]),
    "deferred_tax_assets":("stock", ["DeferredIncomeTaxAssetsNet"]),
    "debt_current":       ("stock", ["LongTermDebtCurrent", "DebtCurrent", "LongTermDebtAndCapitalLeaseObligationsCurrent"]),
    "debt_noncurrent":    ("stock", ["LongTermDebtNoncurrent", "LongTermDebtAndCapitalLeaseObligations"]),
    "related_party_receivables": ("stock", ["DueFromRelatedPartiesCurrent", "AccountsReceivableRelatedPartiesCurrent"]),
    "contract_assets":    ("stock", ["ContractWithCustomerAssetNetCurrent"]),
    "contract_liabilities": ("stock", ["ContractWithCustomerLiabilityCurrent"]),
    "rpo":                ("stock", ["RevenueRemainingPerformanceObligation"]),
    "shares_outstanding": ("stock", ["CommonStockSharesOutstanding"]),
}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def load(kind, cik):
    path = os.path.join(ROOT, "raw", "sec", f"{kind}_{cik:010d}.json")
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        base = "https://data.sec.gov/api/xbrl/companyfacts/CIK{:010d}.json" if kind == "facts" \
            else "https://data.sec.gov/submissions/CIK{:010d}.json"
        data = get(base.format(cik)); time.sleep(0.2)
        json.dump(data, open(path, "w"))
    return json.load(open(path))


def days(a, b):
    return (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days


def build(ticker, cfg):
    facts = load("facts", cfg["cik"])["facts"]["us-gaap"]
    subs = load("subs", cfg["cik"])["filings"]["recent"]
    docs = {a: (d, f, fd, desc) for a, d, f, fd, desc in zip(subs["accessionNumber"], subs["primaryDocument"],
            subs["form"], subs["filingDate"], subs["primaryDocDescription"])}

    # The annual filings we trust: for CN only 6-Ks whose primary doc is the audited annual statements.
    def is_annual(accn):
        if accn not in docs:
            return False
        doc, form, _, _ = docs[accn]
        if form not in cfg["forms"]:
            return False
        if cfg.get("annual_docs_only"):
            return doc.endswith("1231_d2.htm")  # e.g. cni-20251231_d2.htm = audited annual FS
        return True

    # fiscal year ends = the period ends of the 3 most recent annual filings
    # look across ALL revenue tags (companies switch tags over the years) and keep the latest 3 years
    fy_ends = sorted({f["end"] for t in ITEMS["revenue"][1] if t in facts
                      for f in facts[t]["units"].get(cfg["unit"], [])
                      if f.get("fp") == "FY" and is_annual(f["accn"]) and days(f["start"], f["end"]) > 350})[-3:]

    out = {"ticker": ticker, "name": cfg["name"], "currency": cfg["currency"], "scale": "millions",
           "source_system": "SEC EDGAR XBRL companyfacts API", "fiscal_year_ends": fy_ends, "items": {}}
    for item, (kind, tags) in ITEMS.items():
        out["items"][item] = {}
        for end in fy_ends:
            best = None
            for tag in tags:
                if tag not in facts:
                    continue
                unit = cfg["unit"] if cfg["unit"] in facts[tag]["units"] else \
                    ("shares" if "shares" in facts[tag]["units"] else None)
                if unit is None:
                    continue
                for f in facts[tag]["units"][unit]:
                    if f["end"] != end or not is_annual(f["accn"]):
                        continue
                    if kind == "flow" and not (350 < days(f.get("start", end), end) < 380):
                        continue
                    if best is None or f["filed"] > best["filed"]:
                        best = dict(f, tag=tag, unit=unit)
                if best:
                    break  # first tag in priority order that has data wins
            if best:
                doc = docs[best["accn"]][0]
                if cfg.get("annual_docs_only"):
                    doc = doc.replace("_d2", "")  # the 6-K wrapper; audited statements are in cni-YYYYMMDD.htm
                url = (f"https://www.sec.gov/Archives/edgar/data/{cfg['cik']}/"
                       f"{best['accn'].replace('-', '')}/{doc}")
                val = best["val"] if best["unit"] == "shares" else round(best["val"] / 1e6, 3)
                out["items"][item][end] = {"value": val, "tag": best["tag"], "accn": best["accn"],
                                           "form": best["form"], "filed": best["filed"], "source": url}
            else:
                out["items"][item][end] = None
    return out


if __name__ == "__main__":
    os.makedirs(os.path.join(ROOT, "data"), exist_ok=True)
    for t, c in COMPANIES.items():
        d = build(t, c)
        json.dump(d, open(os.path.join(ROOT, "data", f"{t.lower()}.json"), "w"), indent=1)
        missing = [k for k, v in d["items"].items() if any(x is None for x in v.values())]
        print(t, d["fiscal_year_ends"], "missing:", missing)
