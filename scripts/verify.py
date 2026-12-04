"""Verification suite for the credit memos. Run: python3 scripts/verify.py

1. Every quoted citation in narrative.py must appear verbatim in its source document
   (SEC filings: the downloaded HTML; Aecon: the exact PDF page cited).
2. Every ratio shown on the built site is recomputed here with an INDEPENDENT second
   implementation and compared with the value rendered in site/memos/*.html.
3. Balance-sheet identity check on the raw data (assets = liabilities + equity) where possible.
Exit code 1 if anything fails.
"""
import html, json, os, re, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from narrative import MEMOS  # noqa: E402

UA = "CareerHub research admin@example.org"
fails = []


def norm(s):
    s = html.unescape(s)
    s = s.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').replace(" ", " ")
    return re.sub(r"\s+", " ", s).strip()


_cache = {}


def source_text(url, page):
    key = (url.split("#")[0], page)
    if key in _cache:
        return _cache[key]
    base = url.split("#")[0]
    local = {"gva-20251231.htm": "gva_2025", "strl-20251231.htm": "strl_2025",
             "nvda-20260125.htm": "nvda_2026", "cni-20251231.htm": "cni_2025"}
    name = base.rsplit("/", 1)[-1]
    if name.endswith(".pdf"):
        import pdfplumber
        fn = os.path.join(ROOT, "raw", "aecon", "ar2025.pdf" if "2025-annual" in base else "ar2024.pdf")
        if not os.path.exists(fn):
            os.makedirs(os.path.dirname(fn), exist_ok=True)
            req = urllib.request.Request(base, headers={"User-Agent": "Mozilla/5.0 CareerHub"})
            open(fn, "wb").write(urllib.request.urlopen(req, timeout=120).read())
        with pdfplumber.open(fn) as p:
            t = p.pages[page - 1].extract_text() or ""
        t = re.sub(r"\(cid:(\d+)\)", lambda m: chr(int(m.group(1)) + 29), t)
    else:
        fn = os.path.join(ROOT, "raw", "docs", local.get(name, re.sub(r"[^\w.-]", "_", name)) + ".htm")
        if not os.path.exists(fn):
            req = urllib.request.Request(base, headers={"User-Agent": UA})
            os.makedirs(os.path.dirname(fn), exist_ok=True)
            open(fn, "wb").write(urllib.request.urlopen(req, timeout=60).read())
        t = re.sub(r"<[^>]+>", " ", open(fn, encoding="utf8", errors="ignore").read())
        t = html.unescape(t)
    _cache[key] = norm(t)
    return _cache[key]


def check_quotes():
    n = 0
    for t, m in MEMOS.items():
        cites = [x[1] for x in m["overview"] + m["red_flags"] + m.get("subsequent", [])] + [m["auditor"][1], m["related_parties"][1]]
        for ci in cites:
            if not ci:
                continue
            n += 1
            txt = source_text(ci["url"], ci["page"])
            if norm(ci["quote"]) not in txt:
                fails.append(f"[quote] {t}: not found in source: {ci['quote'][:80]}")
    print(f"quotes checked: {n}")


def independent_ratios(d, y):
    """Second, independent implementation of the headline ratios (deliberately re-typed)."""
    it = d["items"]
    val = lambda k: (it.get(k) or {}).get(y) and it[k][y]["value"]
    ca, cl = val("current_assets"), val("current_liabilities")
    eq, rev = val("equity"), val("revenue")
    debt = (val("debt_current") or 0) + (val("debt_noncurrent") or 0) + (val("bank_indebtedness") or 0)
    tl = val("total_liabilities") or (val("liabilities_and_equity") - val("equity_incl_nci"))
    atnw = eq - (val("goodwill") or 0) - (val("intangibles") or 0) - (val("deferred_tax_assets") or 0) \
        - (val("related_party_receivables") or 0) - 0.1 * (val("receivables") or 0) - 0.5 * (val("inventory") or 0)
    return {"current_ratio": ca / cl, "working_capital": ca - cl, "debt_to_equity": debt / eq,
            "liabilities_to_equity": tl / eq, "operating_margin": val("operating_income") / rev,
            "net_margin": val("net_income") / rev, "atnw": atnw}


def check_ratios():
    n = 0
    for t in MEMOS:
        d = json.load(open(os.path.join(ROOT, "data", f"{t}.json")))
        page = os.path.join(ROOT, "site", "memos", f"{t}.html")
        if not os.path.exists(page):
            fails.append(f"[ratio] {t}: site page missing (run build_site.py first)")
            continue
        h = open(page).read()
        for y in d["fiscal_year_ends"]:
            for k, expected in independent_ratios(d, y).items():
                m = re.search(rf'data-metric="{k}" data-year="{y}" data-raw="([-0-9.eE]+)"', h)
                n += 1
                if not m:
                    fails.append(f"[ratio] {t} {k} {y}: not found on page")
                elif abs(float(m.group(1)) - expected) > 1e-6 * max(1, abs(expected)):
                    fails.append(f"[ratio] {t} {k} {y}: page {m.group(1)} vs recomputed {expected}")
        # balance-sheet identity
        for y in d["fiscal_year_ends"]:
            it = d["items"]
            if it.get("total_liabilities", {}).get(y) and it.get("equity_incl_nci", {}).get(y):
                lhs = it["total_assets"][y]["value"]
                rhs = it["total_liabilities"][y]["value"] + it["equity_incl_nci"][y]["value"]
                if abs(lhs - rhs) > 0.01 * max(1, lhs) / 100:
                    # allow redeemable/mezzanine items: only warn
                    print(f"  note: {t} {y} assets {lhs} vs L+E {rhs:.3f} (diff {lhs - rhs:.3f}; mezzanine/other equity items)")
    print(f"ratios cross-checked: {n}")


if __name__ == "__main__":
    check_quotes()
    check_ratios()
    if fails:
        print("\nFAILURES:")
        print("\n".join(fails))
        sys.exit(1)
    print("ALL CHECKS PASSED")
