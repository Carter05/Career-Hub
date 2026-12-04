// Make the files a browser has to draw: link-preview images (src/og/*.png) and the resume PDF
// (downloads/carter-alton-resume.pdf). Run after build_site.py:
//   python3 scripts/build_site.py && node scripts/make_assets.js && python3 scripts/build_site.py
// Plain English: it opens the built site in a headless browser, reads each memo's name and
// recommendation from the page itself (so the images never disagree with the memos), draws a
// 1200x630 card in the site's style for each, and prints the resume page to PDF.
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.dirname(__dirname);
const SITE = path.join(ROOT, "site");
const TYPES = { ".html": "text/html", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png", ".js": "text/javascript" };

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split("?")[0]);
      if (p.endsWith("/")) p += "index.html";
      const f = path.join(SITE, p);
      if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
      fs.createReadStream(f).pipe(res);
    }).listen(0, () => resolve(srv));
  });
}

const card = (base, eyebrow, title, rows, foot) => `<!doctype html><html><head><link rel="stylesheet" href="${base}/assets/styles.css">
<style>body{margin:0;width:1200px;height:630px;background:#FAF7F0;overflow:hidden}
.c{position:absolute;inset:0;padding:70px 80px;border-top:14px solid #14284B;display:flex;flex-direction:column}
.w{font:500 34px/1 var(--serif);font-variant:small-caps;color:#14284B;letter-spacing:.01em}
.e{margin-top:auto;font:500 18px var(--sans);letter-spacing:.16em;text-transform:uppercase;color:#8C2A1F}
h1{font-size:72px;margin:18px 0 0;max-width:1000px;line-height:1.05}
.r{display:flex;gap:56px;margin-top:34px;border-top:2px solid #14284B;padding-top:18px}
.r div{font:16px var(--sans);color:#5B6372;letter-spacing:.06em;text-transform:uppercase}
.r b{display:block;font:400 40px/1.1 var(--serif);color:#14284B;letter-spacing:0;text-transform:none;margin-top:6px}
.f{position:absolute;right:80px;top:78px;font:15px var(--sans);letter-spacing:.14em;text-transform:uppercase;color:#5B6372}</style></head>
<body><div class="c"><div class="w">Carter Alton</div><div class="f">${foot}</div><div class="e">${eyebrow}</div><h1>${title}</h1>
<div class="r">${rows.map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join("")}</div></div></body></html>`;

(async () => {
  const srv = await serve();
  const base = `http://localhost:${srv.address().port}`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(`${base}/404.html`); // same origin as the fonts, so the browser is allowed to load them
  const draw = async (html, file) => {
    await page.setContent(html, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: file });
  };
  const og = path.join(ROOT, "src", "og");
  fs.mkdirSync(og, { recursive: true });

  // Home card
  await draw(card(base, "Credit · Surety · Corporate Finance", "I read contractors’ balance sheets for a living.",
    [["Credit memos", "5"], ["Ratios checked", "105"], ["Sources", "Every figure"]], "Portfolio"), path.join(og, "home.png"));

  // One card per memo, values read from the built memo page
  for (const f of fs.readdirSync(path.join(SITE, "memos")).filter((x) => x.endsWith(".html") && x !== "index.html")) {
    const t = f.replace(".html", "");
    const p2 = await browser.newPage();
    await p2.goto(`${base}/memos/${f}`);
    const d = await p2.evaluate(() => ({
      name: document.querySelector("h1").textContent.trim(),
      verdict: document.querySelector(".verdict h3").textContent.trim(),
      kv: [...document.querySelectorAll(".aside .kv")].slice(0, 3).map((k) => [k.querySelector("span").textContent, k.querySelector("b").textContent]),
    }));
    await p2.close();
    await draw(card(base, "Credit memo", d.name, [["Recommendation", d.verdict], ...d.kv.slice(0, 2)], "Surety-style analysis"), path.join(og, `memo-${t}.png`));
  }

  // Resume PDF (Letter, uses the print stylesheet)
  const rp = await browser.newPage();
  await rp.goto(`${base}/resume/`, { waitUntil: "networkidle" });
  fs.mkdirSync(path.join(ROOT, "downloads"), { recursive: true });
  await rp.pdf({ path: path.join(ROOT, "downloads", "carter-alton-resume.pdf"), format: "Letter", printBackground: false,
                 margin: { top: "0.5in", bottom: "0.5in", left: "0.6in", right: "0.6in" } });
  await browser.close();
  srv.close();
  console.log("made src/og/*.png and downloads/carter-alton-resume.pdf");
})();
