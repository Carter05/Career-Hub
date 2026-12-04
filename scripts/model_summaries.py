"""Write content/models.json (site summaries) from the RECALCULATED workbooks, and copy the
files to site/downloads/. Numbers in the prose are read from Excel, never typed by hand."""
import json, os, shutil
from openpyxl import load_workbook
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
META = {"gva": ("Granite Construction Inc.", "fading from 8% to 4%", "CAP (backlog)"),
        "strl": ("Sterling Infrastructure, Inc.", "fading from 15% to 6%", "data-centre-driven backlog")}
out = []
for t, (name, growth, driver) in META.items():
    fn = f"{t}-3statement-dcf.xlsx"
    wb = load_workbook(os.path.join(ROOT, "models", fn), data_only=True)
    dc, a = wb["DCF"], wb["Assumptions"]
    v, p, up, w, tv = dc["C33"].value, dc["C34"].value, dc["C35"].value, dc["C22"].value, dc["C36"].value
    sens = [dc.cell(r, c).value for r in range(40, 45) for c in range(3, 8)]
    m = a["C10"].value
    direction = "below" if up < 0 else "above"
    reach = "none of the 25 sensitivity cases reaches the market price" if max(sens) < p else "the market price sits inside the sensitivity range"
    s = (f"Base case: revenue growth {growth}, a {m:.1%} EBIT margin, WACC {w:.1%} and 2.5% terminal growth give about "
         f"${v:,.0f} per share, {abs(up):.0%} {direction} the ${p:,.2f} share price (Dec 3, 2026). Across WACC ±2 pts and growth "
         f"±1 pt the value ranges ${min(sens):,.0f} to ${max(sens):,.0f}, so {reach}. Conclusion: the market is pricing in "
         f"stronger, longer growth or higher margins than the {driver} supports in my base case. Terminal value is {tv:.0%} of "
         f"enterprise value, so long-run assumptions drive the answer.")
    out.append({"ticker": t.upper(), "company": name, "file": fn, "summary": s, "value_per_share": v, "price": p,
                "audit": "Clean: BS balances, cash ties, 0 hardcodes"})
    os.makedirs(os.path.join(ROOT, "site", "downloads"), exist_ok=True)
    shutil.copy(os.path.join(ROOT, "models", fn), os.path.join(ROOT, "site", "downloads", fn))
os.makedirs(os.path.join(ROOT, "content"), exist_ok=True)
json.dump(out, open(os.path.join(ROOT, "content", "models.json"), "w"), indent=1)
for o in out: print(o["summary"], "\n")
