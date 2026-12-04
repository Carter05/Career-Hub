"""Build the static website into site/. Run: python3 scripts/build_site.py

Plain English: this reads the sourced data (data/), the memo text (narrative.py), the
recalculated ratios (ratios.py) and any approved content (content/), then writes plain
HTML files. No framework, no server: Vercel just serves the files, so pages load fast.
"""
import datetime as dt, glob, html, json, os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import ratios as R  # noqa: E402
from narrative import MEMOS  # noqa: E402

SITE = os.path.join(ROOT, "site")
CONTENT = os.path.join(ROOT, "content")
CFG = json.load(open(os.path.join(ROOT, "src", "config.json")))
ORDER = ["are", "gva", "strl", "cni", "nvda"]
e = html.escape

# ---------------------------------------------------------------- KaTeX (pre-rendered)
_tex_queue = []


def tex(s, display=False):
    """Queue a formula; returns a placeholder replaced after one batched KaTeX call."""
    _tex_queue.append((s, display))
    return f"@@TEX{len(_tex_queue) - 1}@@"


def render_tex(pages):
    if not _tex_queue:
        return pages
    payload = json.dumps([{"tex": t, "display": d} for t, d in _tex_queue])
    out = subprocess.run(["node", os.path.join(ROOT, "scripts", "katex_render.js")], input=payload,
                         capture_output=True, text=True, check=True).stdout
    rendered = json.loads(out)
    return {k: re.sub(r"@@TEX(\d+)@@", lambda m: rendered[int(m.group(1))], v) for k, v in pages.items()}


# ---------------------------------------------------------------- formatting
def money(x, cur):
    if x is None:
        return '<span class="muted" title="Not reported in the filing">n/r</span>'
    s = f"{abs(x):,.1f}"
    return f"({s})" if x < 0 else s


def fmt_ratio(k, x):
    if x is None:
        return '<span class="muted" title="Not meaningful / not reported">n/m</span>'
    if k in ("gross_margin", "operating_margin", "net_margin", "roe", "wc_to_revenue", "atnw_to_total_liabilities"):
        return f"{x * 100:.1f}%"
    if k in ("working_capital", "atnw", "ebitda", "total_debt", "total_liabilities"):
        return money(x, "")
    return f"{x:.2f}x"


def year_label(y, t):
    return ("FY" + str(int(y[:4]) + 1)) if t == "nvda" else ("FY" + y[:4])


# ---------------------------------------------------------------- layout
NAV = [("Home", "/"), ("Credit Memos", "/memos/"), ("Models", "/models/"), ("Projects", "/projects/"),
       ("Market Notes", "/notes/"), ("About", "/about/")]


def page(path, title, desc, body, active="/", og_image="/assets/og/home.png"):
    url = CFG["site_url"].rstrip("/") + path
    nav = "".join(f'<a href="{h}"{" aria-current=page" if h == active else ""}>{n}</a>' for n, h in NAV)
    return f"""<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{e(CFG['name'])}, Credit &amp; Surety">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{CFG['site_url'].rstrip('/')}{og_image}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0E1A2B">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/source-serif-4-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/katex/katex.min.css">
<link rel="stylesheet" href="/assets/styles.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-head"><div class="wrap">
<a class="brand" href="/">{e(CFG['name'])}<span>.</span></a>
<button class="menu-btn" aria-expanded="false" aria-controls="nav" onclick="var n=document.getElementById('nav');var o=n.classList.toggle('open');this.setAttribute('aria-expanded',o)">Menu</button>
<nav id="nav" class="nav" aria-label="Main">{nav}</nav>
</div></header>
<main id="main">{body}</main>
<footer class="site-foot"><div class="wrap">
<span>&copy; {dt.date.today().year} {e(CFG['name'])}. Independent analysis of public filings only; not investment or credit advice, and not the view of any employer.</span>
<span>Every figure links to its source filing. <a href="/about/#method">Method</a></span>
</div></footer>
</body></html>"""


# ---------------------------------------------------------------- memo pages
FIG_ROWS = [("Revenue", "revenue"), ("Gross profit", "gross_profit"), ("Operating income (EBIT)", "operating_income"),
            ("Depreciation & amortization", "da"), ("Interest expense", "interest_expense"), ("Net income (to shareholders)", "net_income"),
            ("Cash from operations", "cfo"), ("Capital expenditure", "capex"), ("Cash & equivalents", "cash"),
            ("Receivables", "receivables"), ("Inventory", "inventory"), ("Current assets", "current_assets"),
            ("Total assets", "total_assets"), ("Current liabilities", "current_liabilities"),
            ("Total liabilities", "total_liabilities"), ("Shareholders' equity", "equity"), ("Goodwill", "goodwill"),
            ("Intangible assets (ex-goodwill)", "intangibles"), ("Deferred tax assets", "deferred_tax_assets"),
            ("Current debt", "debt_current"), ("Long-term debt", "debt_noncurrent"), ("Bank indebtedness", "bank_indebtedness"),
            ("Contract assets / unbilled", "contract_assets"), ("Contract liabilities / deferred revenue", "contract_liabilities")]

RATIO_GROUPS = [
    ("Liquidity", [("Current ratio", "current_ratio"), ("Quick ratio", "quick_ratio"), ("Working capital", "working_capital"),
                   ("Working capital / revenue", "wc_to_revenue")]),
    ("Leverage", [("Debt / equity", "debt_to_equity"), ("Total liabilities / equity", "liabilities_to_equity"),
                  ("Debt / EBITDA", "debt_to_ebitda"), ("Interest coverage", "interest_coverage")]),
    ("Profitability", [("Gross margin", "gross_margin"), ("Operating margin", "operating_margin"),
                       ("Net margin", "net_margin"), ("Return on equity", "roe")]),
]

VERDICT_CLASS = {"Approve": "good", "Approve with conditions": "warn"}


def cell(d, item, y):
    x = d["items"].get(item, {}).get(y)
    if x is None:
        return money(None, "")
    ttl = f"{x.get('doc') or x.get('form', '')} p.{x['page']}" if x.get("page") else f"{x['form']} filed {x['filed']} · XBRL {x['tag']}"
    return f'<a href="{e(x["source"])}" title="{e(ttl)}" rel="noopener">{money(x["value"], "")}</a>'


def cite_html(ci):
    if not ci:
        return '<span class="cite">Author\'s analysis (no filing quote).</span>'
    where = f" (PDF p.{ci['page']})" if ci.get("page") else ""
    return f'<span class="cite">Source{where}: <a href="{e(ci["url"])}" rel="noopener">filing</a> · &ldquo;{e(ci["quote"][:140])}{"…" if len(ci["quote"]) > 140 else ""}&rdquo;</span>'


def memo_page(t):
    d, m = R.load(t), MEMOS[t]
    res, notes = R.compute(d)
    ys = d["fiscal_year_ends"]
    cur = d["currency"]
    last = ys[-1]
    yh = "".join(f"<th scope=col>{year_label(y, t)}</th>" for y in ys)
    # key figures
    rows = []
    for label, k in FIG_ROWS:
        if k not in d["items"] or all(v is None for v in d["items"][k].values()):
            if k in ("bank_indebtedness",):
                continue
        if k == "total_liabilities" and all(d["items"].get(k, {}).get(y) is None for y in ys):
            vals = "".join(f'<td title="Derived: total liabilities &amp; equity minus total equity">{money(res[y]["total_liabilities"], cur)}*</td>' for y in ys)
        else:
            vals = "".join(f"<td>{cell(d, k, y)}</td>" for y in ys)
        rows.append(f"<tr><th scope=row>{label}</th>{vals}</tr>")
    figures = (f'<div class="table-wrap"><table><thead><tr><th scope=col>{cur} millions</th>{yh}</tr></thead><tbody>'
               + "".join(rows) + f'</tbody><caption>Click any number to open the filing it came from. n/r = not reported as a separate line. '
               f'Source system: {e(d["source_system"])}.</caption></table></div>')
    # ratios
    rr = []
    for g, items in RATIO_GROUPS:
        rr.append(f'<tr><th scope=rowgroup colspan="{len(ys) + 2}" style="background:var(--paper-2);font:600 .72rem var(--sans);letter-spacing:.09em;text-transform:uppercase;color:var(--muted)">{g}</th></tr>')
        for label, k in items:
            vals = "".join(f'<td><a href="#figures" data-metric="{k}" data-year="{y}" data-raw="{res[y][k]!r}">{fmt_ratio(k, res[y][k])}</a></td>'
                           if res[y][k] is not None else f'<td>{fmt_ratio(k, None)}</td>' for y in ys)
            rr.append(f'<tr><th scope=row>{label}</th>{vals}<td class="f">{tex(R.FORMULAS[k])}</td></tr>')
    ratio_tbl = (f'<div class="table-wrap"><table><thead><tr><th scope=col>Ratio</th>{yh}<th scope=col style="text-align:left">Formula</th></tr></thead><tbody>'
                 + "".join(rr) + '</tbody><caption>Every ratio is recalculated in code (scripts/ratios.py) from the linked figures above and cross-checked by an independent implementation (scripts/verify.py).</caption></table></div>')
    # working capital & backlog
    bl_label = (d["items"]["rpo"][last] or {}).get("label", "Remaining performance obligations (RPO)") if d["items"].get("rpo", {}).get(last) else "Backlog"
    wc_rows = [("Working capital", "working_capital"), ("Working capital / revenue", "wc_to_revenue")]
    wct = "".join(f'<tr><th scope=row>{l}</th>' + "".join(f'<td>{fmt_ratio(k, res[y][k])}</td>' for y in ys) + "</tr>" for l, k in wc_rows)
    wct += "<tr><th scope=row>Contract assets</th>" + "".join(f"<td>{cell(d, 'contract_assets', y)}</td>" for y in ys) + "</tr>"
    wct += "<tr><th scope=row>Contract liabilities (billings in excess)</th>" + "".join(f"<td>{cell(d, 'contract_liabilities', y)}</td>" for y in ys) + "</tr>"
    if m["contractor"]:
        wct += f"<tr><th scope=row>{e(bl_label)}</th>" + "".join(f"<td>{cell(d, 'rpo', y)}</td>" for y in ys) + "</tr>"
        wct += "<tr><th scope=row>Backlog cover (years of revenue)</th>" + "".join(
            f'<td><span data-metric="backlog_to_revenue" data-year="{y}" data-raw="{res[y]["backlog_to_revenue"]!r}">{fmt_ratio("backlog_to_revenue", res[y]["backlog_to_revenue"])}</span></td>' for y in ys) + "</tr>"
    else:
        wct += f'<tr><th scope=row>Backlog cover</th><td colspan="{len(ys)}" class="muted">n/m: not a contractor; contracted-backlog ratios are not meaningful</td></tr>'
    wc_tbl = f'<div class="table-wrap"><table><thead><tr><th scope=col>{cur} millions</th>{yh}</tr></thead><tbody>{wct}</tbody></table></div>'
    # ATNW step by step
    steps = res[last]["atnw_steps"]
    at = "".join(f"<tr><th scope=row>{e(lbl)}</th><td>{money(val, cur)}</td></tr>" for lbl, val in steps)
    at += f'<tr class="total"><th scope=row>Adjusted tangible net worth</th><td><span data-metric="atnw" data-year="{last}" data-raw="{res[last]["atnw"]!r}">{money(res[last]["atnw"], cur)}</span></td></tr>'
    for y in ys:  # hidden machine-checkable values for other years
        if y != last:
            at += f'<tr hidden><td data-metric="atnw" data-year="{y}" data-raw="{res[y]["atnw"]!r}"></td></tr>'
    trend = " → ".join(f"{year_label(y, t)} {money(res[y]['atnw'], cur)}" for y in ys)
    atnw_tbl = (f'<div class="table-wrap"><table><thead><tr><th scope=col>{year_label(last, t)}, {cur} millions</th><th scope=col>Amount</th></tr></thead>'
                f'<tbody>{at}</tbody><caption>Trend: {trend}. ATNW / total liabilities: {fmt_ratio("atnw_to_total_liabilities", res[last]["atnw_to_total_liabilities"])}.</caption></table></div>')
    flags = "".join(f"<li>{e(txt)}{cite_html(ci)}</li>" for txt, ci in m["red_flags"])
    overview = "".join(f"<p>{e(txt)}{cite_html(ci)}</p>" for txt, ci in m["overview"])
    cs = "".join(f'<div class="card"><span class="eyebrow">{k}</span><p class="small" style="margin:.5rem 0 0">{e(v)}</p></div>' for k, v in m["three_cs"].items())
    verdict, reason = m["recommendation"]
    vclass = VERDICT_CLASS.get(verdict, "good")
    note_html = "".join(f"<li>{e(n)}</li>" for n in notes)
    kp = res[last]
    body = f"""
<div class="wrap">
<header class="memo-head">
  <span class="eyebrow">Credit memo · {e(m['sector'])}</span>
  <h1>{e(d['name'])}</h1>
  <div class="facts"><span>{e(m['exchange'])}</span><span>{e(m['fy_label'])}</span><span>{e(m['framework'])}</span><span>Figures in {cur} millions</span>
  <span class="no-print"><a href="javascript:print()">Print as one page</a></span></div>
</header>
<div class="memo-grid">
<article>
  <h2>Business overview</h2>{overview}
  <h2 id="figures">Key figures, 3 years</h2>{figures}
  <h2>Liquidity, leverage &amp; profitability</h2>{ratio_tbl}
  <h2>Working capital &amp; backlog</h2>{wc_tbl}
  <h2>Adjusted tangible net worth</h2>
  <p class="small">{tex(R.FORMULAS['atnw'], True)}</p>
  {atnw_tbl}
  <h2>Red flags</h2><ul class="flags">{flags}</ul>
  {('<h3>Since year-end</h3><ul class="flags">' + "".join(f"<li>{e(txt)}{cite_html(ci)}</li>" for txt, ci in m["subsequent"]) + '</ul>') if m.get("subsequent") else ''}
  <h3>Auditor &amp; related parties</h3>
  <p class="small">{e(m['auditor'][0])}{cite_html(m['auditor'][1])}</p>
  <p class="small">{e(m['related_parties'][0])}{cite_html(m['related_parties'][1])}</p>
  <h2>The 3 Cs of surety</h2><div class="cs">{cs}</div>
  {'<h3>Data notes</h3><ul class="small muted">' + note_html + '</ul>' if note_html else ''}
</article>
<aside class="aside">
  <div class="verdict"><span class="pill {vclass}" style="color:#E8D4AE;border-color:#E8D4AE">Recommendation</span>
  <h3>{e(verdict)}</h3><p>{e(reason)}</p></div>
  <div class="card" style="margin-top:1rem">
    <span class="eyebrow">{year_label(last, t)} snapshot</span>
    <div class="kv"><span>Current ratio</span><b>{fmt_ratio('current_ratio', kp['current_ratio'])}</b></div>
    <div class="kv"><span>Liabilities / equity</span><b>{fmt_ratio('liabilities_to_equity', kp['liabilities_to_equity'])}</b></div>
    <div class="kv"><span>Operating margin</span><b>{fmt_ratio('operating_margin', kp['operating_margin'])}</b></div>
    <div class="kv"><span>ATNW ({cur}m)</span><b>{money(kp['atnw'], cur)}</b></div>
    <div class="kv"><span>ATNW / liabilities</span><b>{fmt_ratio('atnw_to_total_liabilities', kp['atnw_to_total_liabilities'])}</b></div>
  </div>
  <p class="small muted" style="margin-top:1rem">The 3 Cs and recommendation are my own analysis of public information, written for learning. They are not a credit decision or advice.</p>
</aside>
</div></div>"""
    desc = f"Surety-style credit memo on {d['name']}: 3-year figures, ratios, adjusted tangible net worth, red flags, recommendation: {verdict}."
    return page(f"/memos/{t}.html", f"{d['name']}: Credit Memo", desc, body, "/memos/", f"/assets/og/memo-{t}.png"), (d, res, m)


def memos_index(summaries):
    cards = []
    for t in ORDER:
        d, res, m = summaries[t]
        last = d["fiscal_year_ends"][-1]
        verdict = m["recommendation"][0]
        cards.append(f"""<a class="card" href="/memos/{t}.html"><span class="eyebrow">{e(m['exchange'])}</span><h3>{e(d['name'])}</h3>
<p class="small muted" style="min-height:2.6em">{e(m['sector'])}</p>
<div class="kv"><span>Current ratio</span><b>{fmt_ratio('current_ratio', res[last]['current_ratio'])}</b></div>
<div class="kv"><span>Liabilities / equity</span><b>{fmt_ratio('liabilities_to_equity', res[last]['liabilities_to_equity'])}</b></div>
<div class="kv"><span>ATNW ({d['currency']}m)</span><b>{money(res[last]['atnw'], d['currency'])}</b></div>
<p style="margin:.9rem 0 0"><span class="pill {VERDICT_CLASS.get(verdict, 'good')}">{e(verdict)}</span></p></a>""")
    body = f"""<div class="wrap section"><span class="eyebrow">Credit Memos</span><h1>How a surety underwriter reads a contractor</h1>
<p class="lede">Five public companies, three contractors plus two "economy backbone" names, analysed the way I would underwrite a bond programme: liquidity, leverage, profitability, working capital, backlog and adjusted tangible net worth.</p>
<div class="grid" style="margin-top:2rem">{''.join(cards)}</div>
<hr class="rule"><h2>Formulas used</h2><div class="formula-list">{''.join(f'<div>{tex(f, True)}</div>' for f in R.FORMULAS.values())}</div></div>"""
    return page("/memos/", "Credit Memos | Surety-style analysis of public contractors", "Credit memos with sourced figures, recalculated ratios and adjusted tangible net worth for Aecon, Granite, Sterling, CN and NVIDIA.", body, "/memos/")


# ---------------------------------------------------------------- other sections
def read_json(name, default):
    p = os.path.join(CONTENT, name)
    return json.load(open(p)) if os.path.exists(p) else default


def md_to_html(md):
    """Tiny Markdown subset: headings, lists, links, bold, paragraphs (enough for market notes)."""
    out, lst = [], False
    for line in md.splitlines():
        s = e(line.rstrip())
        s = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2" rel="noopener">\1</a>', s)
        s = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", s)
        if s.startswith(("- ", "* ")):
            if not lst:
                out.append("<ul>"); lst = True
            out.append(f"<li>{s[2:]}</li>"); continue
        if lst:
            out.append("</ul>"); lst = False
        if s.startswith("### "):
            out.append(f"<h3>{s[4:]}</h3>")
        elif s.startswith("## "):
            out.append(f"<h2>{s[3:]}</h2>")
        elif s.strip():
            out.append(f"<p>{s}</p>")
    if lst:
        out.append("</ul>")
    return "\n".join(out)


def notes_pages():
    pages = {}
    notes = []
    for f in sorted(glob.glob(os.path.join(CONTENT, "notes", "*.md")), reverse=True):
        raw = open(f).read()
        fm = dict(re.findall(r"^(\w+):\s*(.+)$", raw.split("---")[1], re.M)) if raw.startswith("---") else {}
        if fm.get("approved", "false").strip().lower() != "true":
            continue  # drafts are never published until approved
        body_md = raw.split("---", 2)[2] if raw.startswith("---") else raw
        slug = os.path.basename(f)[:-3]
        notes.append((slug, fm))
        pages[f"notes/{slug}.html"] = page(f"/notes/{slug}.html", fm.get("title", slug), fm.get("summary", "Market note"),
                                           f'<div class="wrap section" style="max-width:780px"><span class="eyebrow">Market note · {e(fm.get("date", ""))}</span>'
                                           f'<h1>{e(fm.get("title", slug))}</h1>{md_to_html(body_md)}<p class="small muted">Every point links to its source. Not investment advice.</p></div>', "/notes/")
    items = "".join(f'<a class="card" href="/notes/{s}.html"><span class="eyebrow">{e(fm.get("date", ""))}</span><h3>{e(fm.get("title", s))}</h3><p class="small muted">{e(fm.get("summary", ""))}</p></a>' for s, fm in notes)
    empty = '<div class="card"><p class="muted" style="margin:0">The first weekly note will appear here once it has been reviewed and approved. Drafts are never published automatically.</p></div>'
    pages["notes/index.html"] = page("/notes/", "Market Notes | Construction, credit & rates", "Short weekly notes on construction, infrastructure, credit conditions and surety, with every point sourced.",
                                     f'<div class="wrap section"><span class="eyebrow">Market Notes</span><h1>The week in construction credit</h1><p class="lede">A short weekly read on construction and infrastructure, credit conditions, the Bank of Canada and the Fed, and the surety market. Every point links to its source.</p><div class="grid" style="margin-top:2rem">{items or empty}</div></div>', "/notes/")
    return pages, notes


def models_page():
    models = read_json("models.json", [])
    cards = "".join(f"""<div class="card"><span class="eyebrow">{e(mo['ticker'])} · 3-statement + DCF</span><h3>{e(mo['company'])}</h3>
<p class="small">{e(mo['summary'])}</p>
<div class="kv"><span>Model checks</span><b>{e(mo['audit'])}</b></div>
<p style="margin:1rem 0 0"><a class="btn" href="/downloads/{e(mo['file'])}" download>Download Excel model</a></p></div>""" for mo in models)
    how = """<h2>How the models are built</h2>
<ul><li><b>Blue</b> cells are inputs (historical figures from the 10-K and stated assumptions); <b>black</b> cells are formulas. No hardcoded numbers sit inside formulas.</li>
<li>An <b>Assumptions</b> tab lists every input with its source link.</li>
<li>Checks tab: balance sheet balances every year, cash on the cash-flow statement ties to the balance sheet, and a sensitivity table shows value per share across WACC and terminal growth.</li></ul>"""
    body = f'<div class="wrap section"><span class="eyebrow">Models</span><h1>Three-statement models &amp; DCF</h1><p class="lede">Integrated Excel models I built from the latest 10-K filings, then audited.</p><div class="grid" style="margin-top:2rem">{cards}</div>{how}<p>{tex(r"EV=\sum_{t=1}^{5}\frac{UFCF_t}{(1+WACC)^t}+\frac{UFCF_5(1+g)}{(WACC-g)(1+WACC)^5}", True)}</p></div>'
    return page("/models/", "Models | 3-statement & DCF in Excel", "Downloadable, audited 3-statement and DCF models for Granite Construction and Sterling Infrastructure.", body, "/models/")


def projects_page():
    fa = read_json("fa_demo.json", None)
    fa_card = ""
    if fa:
        fa_card = f"""<div class="card"><span class="eyebrow">Tool · Claude Code skill</span><h3>FA template auto-filler (demo on public data)</h3>
<p class="small">{e(fa['summary'])}</p>
<div class="kv"><span>Company (public filing)</span><b>{e(fa['company'])}</b></div>
<div class="kv"><span>Lines mapped</span><b>{fa['lines_mapped']}</b></div>
<div class="kv"><span>Lines flagged for review</span><b>{fa['lines_flagged']}</b></div>
<div class="kv"><span>Net income ties</span><b>{e(fa['ties'])}</b></div>
<p style="margin:1rem 0 0"><a class="btn" href="/downloads/{e(fa['file'])}" download>Download demo workbook</a></p></div>"""
    gm_img = '<img src="/assets/globe-and-mind.png" alt="Screenshot of the Globe &amp; Mind app home screen" width="1280" height="800" loading="lazy" style="border-radius:10px;border:1px solid var(--rule);margin-bottom:1rem">' \
        if os.path.exists(os.path.join(ROOT, "src", "globe-and-mind.png")) else ""
    body = f"""<div class="wrap section"><span class="eyebrow">Projects</span><h1>Things I have built</h1>
<div class="grid" style="margin-top:2rem">
<div class="card">{gm_img}<span class="eyebrow">Web app</span><h3>Globe &amp; Mind</h3>
<p class="small">My learning web app, live on Vercel. Opens in a new tab.</p>
<p style="margin:1rem 0 0"><a class="btn" href="{e(CFG['globe_and_mind_url'])}" target="_blank" rel="noopener">Open Globe &amp; Mind ↗</a></p></div>
{fa_card}</div></div>"""
    return page("/projects/", "Projects | Globe & Mind and the FA auto-filler", "Projects: Globe & Mind, and a demo of my financial-analysis template auto-filler on public data.", body, "/projects/")


def about_page():
    li = CFG["linkedin"]
    li_html = f'<a class="btn" href="{e(li)}" target="_blank" rel="noopener">LinkedIn ↗</a>' if li else '<span class="btn ghost" aria-disabled="true">LinkedIn: link coming soon</span>'
    body = f"""<div class="wrap section" style="max-width:820px"><span class="eyebrow">About</span><h1>{e(CFG['name'])}</h1>
<p class="lede">{e(CFG['headline'])}</p>
<h2>What I do</h2><p>I analyse contractors' financial statements to decide how much surety credit (performance and payment bonds) they can safely support. That means spreading statements, adjusting for assets that would not survive a default, and judging character, capacity and capital.</p>
<h2>Education</h2><p>Honours BA, Economics, Wilfrid Laurier University (expected April 2027).</p>
<h2>Resume</h2><p>A resume is available on request through LinkedIn.</p>
<h2>Contact</h2><div class="actions">{li_html}</div>
<h2 id="method">Method &amp; integrity</h2>
<ul><li>Every figure comes from an official filing (SEC EDGAR, or the company's own audited annual report / SEDAR+) and links to it.</li>
<li>Ratios are recalculated in code from those figures and checked by a second, independent implementation.</li>
<li>Where something is not reported or cannot be verified, it is marked <i>n/r</i> or "Not verified", never estimated.</li>
<li>No client or employer information appears anywhere on this site.</li></ul></div>"""
    return page("/about/", f"About {CFG['name']}", f"About {CFG['name']}: surety underwriting, credit analysis and economics.", body, "/about/")


def home_page(summaries, notes):
    latest = ""
    if notes:
        s, fm = notes[0]
        latest = f'<a class="card" href="/notes/{s}.html"><span class="eyebrow">Latest market note · {e(fm.get("date", ""))}</span><h3>{e(fm.get("title", s))}</h3><p class="small muted">{e(fm.get("summary", ""))}</p></a>'
    cards = "".join(f'<a class="card" href="/memos/{t}.html"><span class="eyebrow">{e(summaries[t][2]["exchange"])}</span><h3>{e(summaries[t][0]["name"])}</h3><p style="margin:.6rem 0 0"><span class="pill {VERDICT_CLASS.get(summaries[t][2]["recommendation"][0], "good")}">{e(summaries[t][2]["recommendation"][0])}</span></p></a>' for t in ORDER)
    body = f"""<section class="hero"><div class="wrap">
<span class="eyebrow">Credit · Surety · Economics</span>
<h1>{e(CFG['name'])}</h1>
<p class="lede">{e(CFG['headline'])}<br>{e(CFG['tagline'])}</p>
<div class="actions"><a class="btn" href="/memos/">Read the credit memos</a><a class="btn ghost" href="/models/">Download the models</a></div>
</div></section>
<section class="wrap section"><span class="eyebrow">Credit memos</span><h2 style="margin-top:.4rem">Public contractors, underwritten</h2>
<div class="grid">{cards}</div></section>
<section class="wrap section" style="padding-top:0"><div class="grid">
<a class="card" href="/models/"><span class="eyebrow">Models</span><h3>3-statement &amp; DCF in Excel</h3><p class="small muted">Granite and Sterling, audited: balance sheet balances, cash ties, sensitivity tables.</p></a>
<a class="card" href="/projects/"><span class="eyebrow">Projects</span><h3>Globe &amp; Mind · FA auto-filler</h3><p class="small muted">A learning app, and a tool that spreads audited statements into an FA template.</p></a>
{latest or '<a class="card" href="/notes/"><span class="eyebrow">Market notes</span><h3>Weekly construction credit notes</h3><p class="small muted">Rates, construction and surety, with every point sourced.</p></a>'}
</div></section>"""
    return page("/", f"{CFG['name']}: Credit & Surety Analyst", CFG["headline"], body, "/")


# ---------------------------------------------------------------- build
def main():
    if os.path.exists(SITE):
        shutil.rmtree(SITE)
    os.makedirs(os.path.join(SITE, "downloads"), exist_ok=True)
    for f in glob.glob(os.path.join(ROOT, "models", "*.xlsx")) + glob.glob(os.path.join(ROOT, "downloads", "*")):
        shutil.copy(f, os.path.join(SITE, "downloads"))
    os.makedirs(os.path.join(SITE, "memos"), exist_ok=True)
    os.makedirs(os.path.join(SITE, "assets", "fonts"), exist_ok=True)
    nm = os.path.join(ROOT, "node_modules")
    for f in ["@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
              "@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2",
              "@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-italic.woff2"]:
        shutil.copy(os.path.join(nm, f), os.path.join(SITE, "assets", "fonts"))
    shutil.copytree(os.path.join(nm, "katex", "dist"), os.path.join(SITE, "assets", "katex"),
                    ignore=shutil.ignore_patterns("*.js", "*.mjs", "contrib", "README*", "*.ttf", "*.woff"))
    shutil.copy(os.path.join(ROOT, "src", "styles.css"), os.path.join(SITE, "assets"))
    for f in ["favicon.svg", "globe-and-mind.png"]:
        if os.path.exists(os.path.join(ROOT, "src", f)):
            shutil.copy(os.path.join(ROOT, "src", f), os.path.join(SITE, "assets", f))
    if os.path.isdir(os.path.join(ROOT, "src", "og")):
        shutil.copytree(os.path.join(ROOT, "src", "og"), os.path.join(SITE, "assets", "og"))
    pages, summaries = {}, {}
    for t in ORDER:
        html_, summaries[t] = memo_page(t)
        pages[f"memos/{t}.html"] = html_
    pages["memos/index.html"] = memos_index(summaries)
    np, notes = notes_pages()
    pages.update(np)
    pages["models/index.html"] = models_page()
    pages["projects/index.html"] = projects_page()
    pages["about/index.html"] = about_page()
    pages["index.html"] = home_page(summaries, notes)
    pages["404.html"] = page("/404.html", "Page not found", "Page not found", '<div class="wrap section"><h1>Page not found</h1><p><a href="/">Return home</a></p></div>')
    pages = render_tex(pages)
    for rel, content in pages.items():
        p = os.path.join(SITE, rel); os.makedirs(os.path.dirname(p), exist_ok=True)
        open(p, "w").write(content)
    # sitemap + robots
    urls = "".join(f"<url><loc>{CFG['site_url'].rstrip('/')}/{r.replace('index.html', '')}</loc></url>" for r in pages if r != "404.html")
    open(os.path.join(SITE, "sitemap.xml"), "w").write(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>')
    open(os.path.join(SITE, "robots.txt"), "w").write(f"User-agent: *\nAllow: /\nSitemap: {CFG['site_url'].rstrip('/')}/sitemap.xml\n")
    print(f"built {len(pages)} pages into site/")


if __name__ == "__main__":
    main()
