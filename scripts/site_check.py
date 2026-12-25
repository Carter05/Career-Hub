"""Fast offline checks on the built public site. Runs on every Vercel deploy (npm run build).
Run: python3 scripts/site_check.py

Plain English: after the pages are generated, this opens every HTML file in site/ and confirms
it has a title, one main heading, link-preview tags, no broken internal links, no "TODO"-style
placeholders, and no trace of the private Career HQ (its name, its files or the private/ folder).
If anything fails, the build fails, so a broken or leaky page is never deployed.
"""
import glob, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "site")
PRIVATE_MARKERS = ["career hq", "hq-password", "vault.json", "applications.json", "contacts.json", "private/", "wins.json"]
NEXT_ROUTES = {"/", "/credit/", "/method/", "/research/"}
PLACEHOLDERS = re.compile(r"\b(TODO|TBD|FIXME|lorem ipsum)\b", re.I)
REQUIRED_PAGES = ["index.html", "about/index.html", "experience/index.html", "memos/index.html", "models/index.html",
                  "projects/index.html", "notes/index.html", "resume/index.html", "contact/index.html"]

problems = []
pages = sorted(glob.glob(os.path.join(SITE, "**", "*.html"), recursive=True))
for rel in REQUIRED_PAGES:
    if not os.path.exists(os.path.join(SITE, rel)):
        problems.append(f"missing page: {rel}")

for p in pages:
    rel = os.path.relpath(p, SITE)
    h = open(p, encoding="utf-8").read()
    low = h.lower()
    if not re.search(r"<title>[^<]{3,}</title>", h):
        problems.append(f"{rel}: no <title>")
    if len(re.findall(r"<h1[ >]", h)) != 1:
        problems.append(f"{rel}: should have exactly one <h1>")
    if rel != "404.html" and 'property="og:image"' not in h:
        problems.append(f"{rel}: no link-preview image tag")
    text = re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>", " ", h, flags=re.S)
    m = PLACEHOLDERS.search(text)
    if m:
        problems.append(f"{rel}: placeholder text '{m.group(0)}'")
    for mk in PRIVATE_MARKERS:
        if mk in low:
            problems.append(f"{rel}: mentions private material ('{mk}')")
    for href in re.findall(r'(?:href|src)="(/[^"#?]*)', h):
        if href in NEXT_ROUTES:  # pages served by the Alton Capital (Next.js) app, not by site/
            continue
        target = os.path.join(SITE, href.lstrip("/"))
        if href.endswith("/"):
            target = os.path.join(target, "index.html")
        if not os.path.exists(target):
            problems.append(f"{rel}: broken internal link {href}")
    for img in re.findall(r"<img [^>]*>", h):
        if 'alt="' not in img:
            problems.append(f"{rel}: image without alt text")

if problems:
    print("SITE CHECK FAILED:\n - " + "\n - ".join(sorted(set(problems))))
    sys.exit(1)
print(f"site check passed: {len(pages)} pages, all required pages present, no broken links, no placeholders, nothing private")
