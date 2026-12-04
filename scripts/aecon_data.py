"""Aecon Group Inc. (TSX: ARE) raw figures, typed from its audited statements.

Aecon is not an SEC filer, so there is no XBRL feed. Each figure below was read from the
official annual report PDFs on Aecon's investor site (the same documents filed on SEDAR+),
and carries the PDF page it came from. Amounts in the statements are C$ thousands; we store
C$ millions. Run: python3 scripts/aecon_data.py  -> data/are.json
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AR25 = "https://aeconcom.b-cdn.net/docs/default-source/investor-briefcase/annual-reports/2025-annual-report.pdf"
AR24 = "https://aeconcom.b-cdn.net/docs/default-source/investor-briefcase/2024-annual-report.pdf"
Y = ["2023-12-31", "2024-12-31", "2025-12-31"]

# item: [(2023 value, doc, page), (2024 ...), (2025 ...)]  values in C$ thousands
# 2024 and 2025 come from the 2025 report (latest presentation); 2023 from the 2024 report.
RAW = {
    "revenue":             [(4643842, AR24, 75), (4242731, AR25, 71), (5434678, AR25, 71)],
    "gross_profit":        [(255626, AR24, 75), (182547, AR25, 71), (394085, AR25, 71)],
    "operating_income":    [(240914, AR24, 75), (-60052, AR25, 71), (87099, AR25, 71)],
    "interest_expense":    [(71034, AR24, 75), (25114, AR25, 71), (71153, AR25, 71)],  # "Finance cost"
    "net_income":          [(161890, AR24, 75), (-59524, AR25, 71), (15162, AR25, 71)],  # attributable to shareholders
    "da":                  [(79087, AR24, 75), (87849, AR25, 71), (106166, AR25, 71)],
    "cfo":                 [(51072, AR24, 78), (7599, AR25, 74), (126620, AR25, 74)],
    "capex":               [(18516, AR24, 78), (51732, AR25, 74), (66569, AR25, 74)],
    "cash":                [(645784, AR24, 74), (438025, AR25, 70), (486019, AR25, 70)],
    "receivables":         [(969756, AR24, 74), (897316, AR25, 70), (1262512, AR25, 70)],
    "inventory":           [(20815, AR24, 74), (21526, AR25, 70), (15949, AR25, 70)],
    "current_assets":      [(2473256, AR24, 74), (2228614, AR25, 70), (2874863, AR25, 70)],
    "total_assets":        [(3195628, AR24, 74), (3226224, AR25, 70), (3990226, AR25, 70)],
    "current_liabilities": [(1783267, AR24, 74), (1943428, AR25, 70), (2606770, AR25, 70)],
    "total_liabilities":   [(2131302, AR24, 74), (2263788, AR25, 70), (3061471, AR25, 70)],
    "liabilities_and_equity": [(3195628, AR24, 74), (3226224, AR25, 70), (3990226, AR25, 70)],
    "equity":              [(1064326, AR24, 74), (956120, AR25, 70), (921740, AR25, 70)],
    "equity_incl_nci":     [(1064326, AR24, 74), (962436, AR25, 70), (928755, AR25, 70)],
    "goodwill":            [(105561, AR24, 107), (151266, AR25, 106), (176358, AR25, 106)],
    # intangibles excluding goodwill = net book value of the non-goodwill columns of the note
    "intangibles":         [(844 + 16608, AR24, 106), (81646 + 10423, AR25, 105), (69762 + 7732, AR25, 105)],
    "deferred_tax_assets": [(93285, AR24, 74), (117939, AR25, 70), (136416, AR25, 70)],
    "debt_current":        [(42608, AR24, 74), (40765, AR25, 70), (43903, AR25, 70)],
    "debt_noncurrent":     [(106770, AR24, 74), (110804, AR25, 70), (110560, AR25, 70)],
    "bank_indebtedness":   [(111700, AR24, 74), (152847, AR25, 70), (257399, AR25, 70)],
    "preferred_shares_utilities": [(157110, AR24, 74), (160300, AR25, 70), (188840, AR25, 70)],
    "contract_assets":     [(719243, AR24, 74), (743198, AR25, 70), (871340, AR25, 70)],   # "Unbilled revenue"
    "contract_liabilities":[(519084, AR24, 74), (595482, AR25, 70), (893079, AR25, 70)],   # "Deferred revenue"
    "related_party_receivables": [None, None, None],  # not presented as a separate line item
}
# Backlog is reported in C$ millions in the MD&A
BACKLOG = [(6157, AR24, 22), (6662, AR25, 18), (10714, AR25, 18)]

out = {"ticker": "ARE", "name": "Aecon Group Inc.", "currency": "CAD", "scale": "millions",
       "source_system": "Aecon annual reports (audited IFRS statements), aecon.com investor site / SEDAR+",
       "fiscal_year_ends": Y, "items": {}}
for item, vals in RAW.items():
    out["items"][item] = {}
    for y, v in zip(Y, vals):
        out["items"][item][y] = None if v is None else {
            "value": round(v[0] / 1000, 3), "source": f"{v[1]}#page={v[2]}", "page": v[2],
            "doc": "2025 Annual Report" if v[1] == AR25 else "2024 Annual Report"}
out["items"]["rpo"] = {y: {"value": v[0], "source": f"{v[1]}#page={v[2]}", "page": v[2],
                           "doc": "2025 Annual Report (MD&A)" if v[1] == AR25 else "2024 Annual Report (MD&A)",
                           "label": "Backlog (company-reported)"} for y, v in zip(Y, BACKLOG)}

if __name__ == "__main__":
    json.dump(out, open(os.path.join(ROOT, "data", "are.json"), "w"), indent=1)
    print("wrote data/are.json")
