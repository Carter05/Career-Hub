"""Recheck random memo numbers against the ORIGINAL filing documents (Step 7 spot check).

  python3 scripts/recheck_numbers.py [--n 10] [--seed 2026]

Why this is independent: the memo figures came from the SEC XBRL data feed (or were typed from
Aecon's PDF). This script ignores that feed. It opens the filing document each figure links to
(10-K / 40-F HTML, or the exact Aecon PDF page) and checks that the number is printed there,
in thousands or in millions, as the statements present it. Results go to VERIFICATION.md.
"""
import argparse, glob, hashlib, html, json, os, random, re, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "career-site verification (personal research) admin@example.com"


def doc_text(url):
    base, _, frag = url.partition("#")
    page = int(frag.split("=")[1]) if frag.startswith("page=") else None
    os.makedirs(os.path.join(ROOT, "raw", "docs"), exist_ok=True)
    fn = os.path.join(ROOT, "raw", "docs", "chk_" + hashlib.sha1(base.encode()).hexdigest()[:12] + os.path.splitext(base)[1])
    if not os.path.exists(fn):
        req = urllib.request.Request(base, headers={"User-Agent": UA if "sec.gov" in base else "Mozilla/5.0 CareerHub"})
        open(fn, "wb").write(urllib.request.urlopen(req, timeout=180).read())
    if base.endswith(".pdf"):
        import pdfplumber
        with pdfplumber.open(fn) as p:
            t = p.pages[page - 1].extract_text() or ""
        t = re.sub(r"\(cid:(\d+)\)", lambda m: chr(int(m.group(1)) + 29), t)
    else:
        t = html.unescape(re.sub(r"<[^>]+>", " ", open(fn, encoding="utf8", errors="ignore").read()))
    return re.sub(r"\s+", " ", t.replace("\xa0", " ")), page


def candidates(v):
    """How the same figure may be printed: thousands (no decimals) or millions (0 or 1 decimals)."""
    a = abs(v)
    c = {f"{round(a * 1000):,}", f"{a:,.0f}", f"{a:,.1f}"}
    return [x for x in c if x not in {"0", "0.0"}]


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--n", type=int, default=10); ap.add_argument("--seed", type=int, default=20261204)
    a = ap.parse_args()
    pool = []
    for f in sorted(glob.glob(os.path.join(ROOT, "data", "*.json"))):
        d = json.load(open(f))
        for item, years in d["items"].items():
            for y, rec in (years or {}).items():
                if rec and rec.get("value") not in (None, 0) and rec.get("source"):
                    pool.append((d["ticker"], d["currency"], item, y, rec))
    rnd = random.Random(a.seed)
    sample = rnd.sample(pool, a.n)
    rows, ok = [], 0
    for t, cur, item, y, rec in sample:
        txt, page = doc_text(rec["source"])
        hit = next((c for c in sorted(candidates(rec["value"]), key=len, reverse=True)
                    if re.search(r"(?<![\d,.])" + re.escape(c) + r"(?![\d]|,\d)", txt)), None)
        ok += bool(hit)
        where = f"p. {page}" if page else rec.get("form", "filing")
        rows.append(f"| {t} | {item.replace('_', ' ')} | {y[:4]} | {rec['value']:,.3f} {cur}m | "
                    f"{'Found' if hit else 'NOT FOUND'}{f' as “{hit}”' if hit else ''} | [{where}]({rec['source']}) |")
    out = (f"# Number spot-check\n\nRandom sample of {a.n} memo figures (seed {a.seed}), each searched for in the "
           f"original filing document it links to. Result: **{ok}/{a.n} found**.\n\n"
           "| Company | Item | FY | Memo value | Result (as printed) | Source |\n|---|---|---|---|---|---|\n" + "\n".join(rows) + "\n")
    open(os.path.join(ROOT, "VERIFICATION.md"), "w").write(out)
    print(out)


if __name__ == "__main__":
    main()
