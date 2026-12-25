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
# Alton Capital: these legacy pages are served inside the Next.js site, so the menu matches the new one.
NAV = [("Research", "/"), ("Credit", "/credit/"), ("Market Notes", "/notes/"),
       ("Experience", "/experience/"), ("About", "/about/"), ("Resume", "/resume/"), ("Contact", "/contact/")]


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
<meta property="og:site_name" content="{e(CFG['name'])}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{CFG['site_url'].rstrip('/')}{og_image}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#14284B">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/newsreader-latin-opsz-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/katex/katex.min.css">
<link rel="stylesheet" href="/assets/styles.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-head"><div class="wrap">
<a class="brand" href="/" aria-label="{e(CFG['name'])}, home"><b>{e(CFG['name'])}</b><i>Credit · Surety · Corporate Finance</i></a>
<button class="menu-btn" aria-expanded="false" aria-controls="nav" onclick="var n=document.getElementById('nav');var o=n.classList.toggle('open');this.setAttribute('aria-expanded',o)">Menu</button>
<nav id="nav" class="nav" aria-label="Main">{nav}</nav>
</div></header>
<main id="main">{body}</main>
<footer class="site-foot"><div class="wrap">
<span><b>{e(CFG['name'])}</b> &nbsp;&copy; {dt.date.today().year}. Independent analysis of public filings only. Not investment or credit advice, and not the view of any employer.</span>
<span>Every figure links to its source filing. <a href="/about/#method">Method</a> · <a href="/contact/">Contact</a></span>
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
        rr.append(f'<tr><th scope=rowgroup colspan="{len(ys) + 2}" class="l" style="font:500 .68rem var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--accent);padding-top:1rem">{g}</th></tr>')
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
  <div class="verdict"><span class="pill">Recommendation</span>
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


def sec(no, title, sub=""):
    """Report-style section heading: italic numeral, title, hairline rule."""
    return f'<div class="sec-head"><span class="no">{no}</span><h2>{title}</h2>{f"<p>{sub}</p>" if sub else ""}</div>'


def memo_table(summaries, with_sector=True):
    """Table 1: the five credit files at a glance, set like a figures table in an annual report."""
    rows = []
    for t in ORDER:
        d, res, m = summaries[t]
        last = d["fiscal_year_ends"][-1]
        r = res[last]
        sector = f'<td class="l small muted">{e(m["sector"])}</td>' if with_sector else ""
        rows.append(f'<tr><th scope=row><a href="/memos/{t}.html">{e(d["name"])}</a><br><span class="small muted">{e(m["exchange"])}</span></th>{sector}'
                    f'<td>{year_label(last, t)}</td><td>{fmt_ratio("current_ratio", r["current_ratio"])}</td>'
                    f'<td>{fmt_ratio("liabilities_to_equity", r["liabilities_to_equity"])}</td>'
                    f'<td>{money(r["atnw"], d["currency"])} <span class="small muted">{d["currency"]}m</span></td>'
                    f'<td class="l">{e(m["recommendation"][0])}</td></tr>')
    sh = '<th scope=col class="l">Sector</th>' if with_sector else ""
    return (f'<div class="tbl-title"><b>Table 1. Credit files at a glance</b><span>Latest fiscal year</span></div>'
            f'<div class="table-wrap"><table><thead><tr><th scope=col>Company</th>{sh}<th scope=col>Year</th><th scope=col>Current ratio</th>'
            f'<th scope=col>Liabilities / equity</th><th scope=col>Adj. tangible net worth</th><th scope=col class="l">My recommendation</th></tr></thead>'
            f'<tbody>{"".join(rows)}</tbody><caption>Source: company 10-K / annual report filings, linked figure by figure inside each memo. '
            f'Ratios recalculated in scripts/ratios.py and cross-checked by scripts/verify.py.</caption></table></div>')


def memos_index(summaries):
    body = f"""<div class="wrap section"><span class="eyebrow">Credit Memos</span><h1>How I read a contractor</h1>
<p class="lede">Five public companies, three contractors and two "economy backbone" names, written up the way I would underwrite a bond programme: liquidity, leverage, profitability, working capital, backlog and adjusted tangible net worth.</p>
{memo_table(summaries)}
{sec("i", "Formulas used", "Every ratio in the memos is calculated from these definitions.")}
<div class="formula-list">{''.join(f'<div>{tex(f, True)}</div>' for f in R.FORMULAS.values())}</div></div>"""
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
                                           f'<div class="wrap section narrow"><span class="eyebrow">Market note · {e(fm.get("date", ""))}</span>'
                                           f'<h1>{e(fm.get("title", slug))}</h1>{md_to_html(body_md)}<p class="small muted">Every point links to its source. Not investment advice.</p>'
                                           f'<p><a href="/notes/">All market notes</a></p></div>', "/notes/")
    items = "".join(f'<div class="entry"><div class="when">{e(fm.get("date", ""))}</div><div><h3><a href="/notes/{s}.html">{e(fm.get("title", s))}</a></h3>'
                    f'<p class="muted">{e(fm.get("summary", ""))}</p></div></div>' for s, fm in notes)
    empty = ('<div class="entry"><div class="when">Next edition</div><div><p>I review each weekly draft before it goes out, so a note appears here '
             'only once I have checked every source. Nothing is published automatically.</p></div></div>')
    pages["notes/index.html"] = page("/notes/", "Market Notes | Construction, credit & rates", "Short weekly notes on construction, infrastructure, credit conditions and surety, with every point sourced.",
                                     f'<div class="wrap section"><span class="eyebrow">Market Notes</span><h1>The week in construction credit</h1>'
                                     f'<p class="lede">A short weekly read on construction and infrastructure, credit conditions, the Bank of Canada and the Fed, and the surety market. Every point links to its source.</p>'
                                     f'<div class="entries" style="margin-top:2.4rem">{items or empty}</div></div>', "/notes/")
    return pages, notes


def models_page():
    models = read_json("models.json", [])
    rows = "".join(f'<tr><th scope=row>{e(mo["company"])}<br><span class="small muted">{e(mo["ticker"])}</span></th>'
                   f'<td>${mo["value_per_share"]:,.0f}</td><td>${mo["price"]:,.2f}</td>'
                   f'<td>{(mo["value_per_share"] / mo["price"] - 1) * 100:+.0f}%</td><td class="l">{e(mo["audit"])}</td>'
                   f'<td class="l"><a href="/downloads/{e(mo["file"])}" download>Excel</a></td></tr>' for mo in models)
    entries = "".join(f'<div class="entry"><div class="when">{e(mo["ticker"])} · 3-statement + DCF</div><div><h3>{e(mo["company"])}</h3>'
                      f'<p>{e(mo["summary"])}</p><p><a class="btn ghost" href="/downloads/{e(mo["file"])}" download>Download the Excel model</a></p></div></div>' for mo in models)
    body = f"""<div class="wrap section"><span class="eyebrow">Models</span><h1>Three-statement models and DCF</h1>
<p class="lede">Integrated Excel models I built from the latest 10-K filings, then audited line by line. Every input is blue and sourced; every calculation is a live formula.</p>
<div class="tbl-title"><b>Table 2. Base-case value against market price</b><span>Prices: close, Dec 3, 2026</span></div>
<div class="table-wrap"><table><thead><tr><th scope=col>Company</th><th scope=col>DCF value / share</th><th scope=col>Share price</th><th scope=col>Difference</th><th scope=col class="l">Model checks</th><th scope=col class="l">File</th></tr></thead>
<tbody>{rows}</tbody><caption>Source: my models (downloadable), built from each company's 10-K on SEC EDGAR. Risk-free rate: Federal Reserve H.15 10-year Treasury, 5.07% (Dec 2, 2026).</caption></table></div>
<div class="entries" style="margin-top:2rem">{entries}</div>
{sec("i", "How the models are built")}
<ul><li><b>Blue</b> cells are inputs (historical figures from the 10-K and stated assumptions); <b>black</b> cells are formulas. No hardcoded numbers sit inside formulas.</li>
<li>An <b>Assumptions</b> tab lists every input with its source link.</li>
<li>A <b>Checks</b> tab confirms the balance sheet balances every year and cash on the cash-flow statement ties to the balance sheet; a sensitivity table shows value per share across WACC and terminal growth.</li></ul>
<p>{tex(r"EV=\sum_{t=1}^{5}\frac{UFCF_t}{(1+WACC)^t}+\frac{UFCF_5(1+g)}{(WACC-g)(1+WACC)^5}", True)}</p></div>"""
    return page("/models/", "Models | 3-statement & DCF in Excel", "Downloadable, audited 3-statement and DCF models for Granite Construction and Sterling Infrastructure.", body, "/models/")


def projects_page():
    fa = read_json("fa_demo.json", None)
    fa_entry = ""
    if fa:
        fa_entry = f"""<div class="entry"><div class="when">Tool · Python + Excel</div><div><h3>FA template auto-filler</h3>
<p>{e(fa['summary'])}</p>
<dl class="facts-row"><div><dt>Demo company</dt><dd>{e(fa['company'])}</dd></div><div><dt>Lines mapped</dt><dd>{fa['lines_mapped']}</dd></div>
<div><dt>Flagged for review</dt><dd>{fa['lines_flagged']}</dd></div><div><dt>Net income ties</dt><dd>{e(fa['ties'])}</dd></div></dl>
<p><a class="btn ghost" href="/downloads/{e(fa['file'])}" download>Download the demo workbook</a></p></div></div>"""
    gm_img = '<img src="/assets/globe-and-mind.png" alt="Screenshot of the Globe &amp; Mind app home screen" width="1280" height="800" loading="lazy">' \
        if os.path.exists(os.path.join(ROOT, "src", "globe-and-mind.png")) else ""
    body = f"""<div class="wrap section"><span class="eyebrow">Projects</span><h1>Things I have built</h1>
<p class="lede">Tools I made to do the analysis faster and more carefully, and one learning project.</p>
<div class="entries" style="margin-top:2.4rem">
{fa_entry}
<div class="entry"><div class="when">Credit research · Python</div><div><h3>Sourced credit memos</h3>
<p>A pipeline that pulls figures from SEC EDGAR and company annual reports, recalculates every ratio, checks each one against a second, independent implementation, and verifies quoted text against the original filing before a page is built.</p>
<p><a href="/memos/">Read the memos</a> · <a href="/about/#method">Method</a></p></div></div>
<div class="entry"><div class="when">Web app</div><div><h3>Globe &amp; Mind</h3>{gm_img}
<p>My learning web app, live on Vercel.</p>
<p><a class="btn ghost" href="{e(CFG['globe_and_mind_url'])}" target="_blank" rel="noopener">Open Globe &amp; Mind (new tab)</a></p></div></div>
</div></div>"""
    return page("/projects/", "Projects | FA auto-filler, credit pipeline, Globe & Mind", "Projects: an FA template auto-filler demoed on public data, a sourced credit-memo pipeline, and Globe & Mind.", body, "/projects/")


def resume_data():
    return read_json("resume.json", {})


def experience_page():
    r = resume_data()
    jobs = "".join(f'<div class="entry"><div class="when">{e(j["dates"])}</div><div><h3>{e(j["title"])}</h3><p class="muted">{e(j["org"])}</p>'
                   f'<ul>{"".join(f"<li>{e(b)}</li>" for b in j["bullets"])}</ul></div></div>' for j in r.get("experience", []))
    edu = "".join(f'<div class="entry"><div class="when">{e(x["dates"])}</div><div><h3>{e(x["credential"])}</h3><p class="muted">{e(x["school"])}</p>'
                  f'{"".join(f"<p>{e(n)}</p>" for n in x.get("notes", []))}</div></div>' for x in r.get("education", []))
    work = "".join(f'<div class="entry"><div class="when">{e(w["kind"])}</div><div><h3><a href="{e(w["url"])}">{e(w["title"])}</a></h3><p>{e(w["detail"])}</p></div></div>'
                   for w in r.get("selected_work", []))
    body = f"""<div class="wrap section"><span class="eyebrow">Experience</span><h1>What I do, and what I have done</h1>
<p class="lede">{e(r.get('summary', ''))}</p>
{sec("01", "Work")}<div class="entries">{jobs}</div>
{sec("02", "Education")}<div class="entries">{edu}</div>
{sec("03", "Selected work", "Public work you can open and check.")}<div class="entries">{work}</div>
<p class="actions"><a class="btn" href="/resume/">View the resume</a><a class="btn ghost" href="/contact/">Get in touch</a></p></div>"""
    return page("/experience/", f"Experience | {CFG['name']}", f"{CFG['name']}: surety underwriting experience, education and selected credit work.", body, "/experience/")


def resume_page():
    r = resume_data()
    li = CFG.get("linkedin") or ""
    contact = [f'<a href="mailto:{e(CFG["email"])}">{e(CFG["email"])}</a>' if CFG.get("email") else "",
               f'<a href="{e(CFG["site_url"])}">{e(CFG["site_url"].replace("https://", ""))}</a>',
               f'<a href="{e(li)}">LinkedIn</a>' if li else ""]
    jobs = "".join(f'<div class="row"><b>{e(j["title"])}</b><span class="small muted">{e(j["dates"])}</span></div><div class="small muted">{e(j["org"])}</div>'
                   f'<ul>{"".join(f"<li>{e(b)}</li>" for b in j["bullets"])}</ul>' for j in r.get("experience", []))
    work = "".join(f'<li><b>{e(w["title"])}.</b> {e(w["detail"])}</li>' for w in r.get("selected_work", []))
    edu = "".join(f'<div class="row"><b>{e(x["credential"])}</b><span class="small muted">{e(x["dates"])}</span></div><div class="small muted">{e(x["school"])}</div>'
                  for x in r.get("education", []))
    skills = "".join(f'<li><b>{e(k)}:</b> {e(v)}</li>' for k, v in r.get("skills", {}).items())
    body = f"""<div class="wrap section"><div class="no-print"><span class="eyebrow">Resume</span>
<p class="small muted" style="margin:.4rem 0 1.4rem">One page. Use <a href="javascript:print()">Print / Save as PDF</a> for a copy, or <a href="/downloads/carter-alton-resume.pdf" download>download the PDF</a>.</p></div>
<article class="resume" aria-label="Resume">
<h1>{e(CFG['name'])}</h1>
<div class="contact">{''.join(f"<span>{c}</span>" for c in contact if c)}</div>
<h2>Profile</h2><p>{e(r.get('summary', ''))}</p>
<h2>Experience</h2>{jobs}
<h2>Selected work</h2><ul>{work}</ul>
<h2>Education</h2>{edu}
<h2>Skills</h2><ul>{skills}</ul>
</article></div>"""
    return page("/resume/", f"Resume | {CFG['name']}", f"Resume of {CFG['name']}: surety underwriting, credit analysis, Honours Economics (Wilfrid Laurier, 2027).", body, "/resume/")


def contact_page():
    li = CFG.get("linkedin") or ""
    user, _, domain = (CFG.get("email") or "@").partition("@")
    body = f"""<div class="wrap section narrow"><span class="eyebrow">Contact</span><h1>Get in touch</h1>
<p class="lede">I am happy to talk about surety, credit and corporate finance roles, or about anything in the memos.</p>
<div class="entries" style="margin-top:2rem">
<div class="entry"><div class="when">Email</div><div><p><a id="em" data-u="{e(user)}" data-d="{e(domain)}" href="#">{e(user)} [at] {e(domain)}</a></p></div></div>
<div class="entry"><div class="when">LinkedIn</div><div><p>{f'<a href="{e(li)}" target="_blank" rel="noopener">My LinkedIn profile (new tab)</a>' if li else 'Profile link coming soon. Email is the fastest way to reach me.'}</p></div></div>
<div class="entry"><div class="when">Resume</div><div><p><a href="/resume/">One-page resume</a> (printable)</p></div></div>
</div>
{sec("i", "Write a message", "This opens your own email app with the message filled in. Nothing is stored on this site.")}
<form class="form" id="cf">
<label>Your name<input name="n" autocomplete="name" required></label>
<label>Organisation<input name="o" autocomplete="organization"></label>
<label>Message<textarea name="m" rows="6" required></textarea></label>
<p><button class="btn" type="submit">Open in my email app</button></p>
<a id="cf-link" href="#" hidden>Send</a>
</form></div>
<script>
(function(){{var a=document.getElementById('em');var t=a.dataset.u+'@'+a.dataset.d;a.textContent=t;a.href='mailto:'+t;
document.getElementById('cf').addEventListener('submit',function(ev){{ev.preventDefault();var f=ev.target;
var s='Hello from '+f.n.value+(f.o.value?' ('+f.o.value+')':'');
var l=document.getElementById('cf-link');l.href='mailto:'+t+'?subject='+encodeURIComponent(s)+'&body='+encodeURIComponent(f.m.value+'\\n\\n'+f.n.value);l.click();}});}})();
</script>"""
    return page("/contact/", f"Contact | {CFG['name']}", f"Contact {CFG['name']} about surety, credit and corporate finance roles.", body, "/contact/")


def about_page():
    body = f"""<div class="wrap section narrow"><span class="eyebrow">About</span><h1>About me</h1>
<p class="lede">{e(CFG['about_lede'])}</p>
{''.join(f"<p>{e(p)}</p>" for p in CFG['about'])}
{sec("i", "Method and integrity", "The rules every page on this site follows.")}
<div id="method"></div>
<ul><li>Every figure comes from an official filing (SEC EDGAR, or the company's own audited annual report or SEDAR+) and links to it.</li>
<li>Ratios are recalculated in code from those figures and checked by a second, independent implementation.</li>
<li>Where something is not reported or cannot be verified, it is marked <i>n/r</i> or "Not verified", never estimated.</li>
<li>No client or employer information appears anywhere on this site.</li></ul>
<p class="actions"><a class="btn" href="/experience/">Experience</a><a class="btn ghost" href="/contact/">Contact</a></p></div>"""
    return page("/about/", f"About {CFG['name']}", f"About {CFG['name']}: surety underwriting, credit analysis and economics.", body, "/about/")


def home_page(summaries, notes):
    latest = ("Weekly notes on construction, credit and rates, published once I have checked every source."
              if not notes else f'Latest: {e(notes[0][1].get("title", ""))} ({e(notes[0][1].get("date", ""))}).')
    contents = [
        ("01", "/memos/", "Credit memos", "Five public companies underwritten the way I would assess a bond programme."),
        ("02", "/models/", "Models", "Audited three-statement and DCF models in Excel, free to download."),
        ("03", "/projects/", "Projects", "An FA template auto-filler, a sourced credit pipeline, and Globe & Mind."),
        ("04", "/notes/", "Market notes", latest),
        ("05", "/experience/", "Experience", "Surety underwriting, and an Honours Economics degree finishing April 2027."),
        ("06", "/resume/", "Resume", "One page, printable."),
        ("07", "/contact/", "Contact", "Email is the fastest way to reach me."),
    ]
    toc = "".join(f'<li><a href="{h}"><span class="no">{n}</span><span><b>{t}</b><span class="d">{d}</span></span><span class="go">Open</span></a></li>'
                  for n, h, t, d in contents)
    body = f"""<section class="cover"><div class="wrap cover-grid"><div>
<span class="eyebrow">Credit · Surety · Corporate Finance</span>
<h1>{e(CFG['home_title'])}</h1>
<p class="lede">{e(CFG['home_lede'])}</p>
<div class="actions"><a class="btn" href="/memos/">Read the credit memos</a><a class="btn ghost" href="/resume/">Resume</a></div>
<div class="meta"><span>Financial Analyst / Underwriter, surety</span><span>Honours Economics, Wilfrid Laurier University (2027)</span><span>Every figure sourced</span></div>
</div>
<aside class="glance" aria-label="At a glance"><h2>At a glance</h2><dl>
<div><dt>5</dt><dd>credit memos on listed companies</dd></div>
<div><dt>105</dt><dd>ratios recalculated and cross-checked in code</dd></div>
<div><dt>36</dt><dd>quoted passages verified against the filings</dd></div>
<div><dt>2</dt><dd>audited three-statement and DCF models</dd></div>
</dl></aside></div></section>
<section class="wrap">{sec("01", "Selected figures", "The five credit files, side by side. Each company name opens the full memo.")}
{memo_table(summaries, with_sector=False)}
{sec("02", "Contents")}<ol class="contents">{toc}</ol></section>"""
    return page("/", f"{CFG['name']} | Credit, Surety & Corporate Finance", CFG["headline"], body, "/")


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
    for f in ["@fontsource-variable/newsreader/files/newsreader-latin-opsz-normal.woff2",
              "@fontsource-variable/newsreader/files/newsreader-latin-opsz-italic.woff2",
              "@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2",
              "@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-italic.woff2"]:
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
    pages["experience/index.html"] = experience_page()
    pages["resume/index.html"] = resume_page()
    pages["contact/index.html"] = contact_page()
    pages["index.html"] = home_page(summaries, notes)
    pages["404.html"] = page("/404.html", "Page not found", "Page not found", '<div class="wrap section narrow"><span class="eyebrow">404</span><h1>Page not found</h1><p>The page you asked for is not here. <a href="/">Return to the contents</a>.</p></div>')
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
