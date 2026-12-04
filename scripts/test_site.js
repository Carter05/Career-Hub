// Click-test the public site (live or local). Run: node scripts/test_site.js [URL] [--shots DIR]
// Plain English: starting from the home page, it follows every internal link it finds (so a page
// nobody links to, or a broken link, is caught), opens each page at phone and desktop size, and
// checks: one heading, no sideways scrolling, no console errors, images have alt text, link-preview
// tags exist, formulas rendered (memos), downloads respond, the phone menu opens, the contact form
// builds an email, and no page mentions the private Career HQ.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const BASE = (process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "https://carter-alton-portfolio.vercel.app").replace(/\/$/, "");
const si = process.argv.indexOf("--shots");
const SHOTS = si > -1 ? process.argv[si + 1] : null;
let fails = 0, passes = 0;
const check = (c, m) => { if (c) passes++; else { fails++; console.log("  FAIL " + m); } };

(async () => {
  const browser = await chromium.launch();
  // 1. crawl
  const seen = new Set(["/"]), queue = ["/"], files = new Set();
  const crawler = await browser.newPage();
  while (queue.length) {
    const p = queue.shift();
    const r = await crawler.goto(BASE + p, { waitUntil: "domcontentloaded" });
    check(r && r.status() === 200, `${p} returns 200 (got ${r && r.status()})`);
    const hrefs = await crawler.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href")));
    for (let h of hrefs) {
      if (!h || !h.startsWith("/") || h.startsWith("//")) continue;
      h = h.split("#")[0];
      if (/\.(xlsx|pdf|png)$/.test(h)) { files.add(h); continue; }
      if (h && !seen.has(h)) { seen.add(h); queue.push(h); }
    }
  }
  await crawler.close();
  for (const f of files) {
    const r = await (await browser.newContext()).request.get(BASE + f);
    check(r.status() === 200, `download ${f} returns 200`);
  }
  console.log(`  ok  crawled ${seen.size} pages and ${files.size} downloads`);

  // 2. every page at two sizes
  for (const [label, opts] of [["desktop", { viewport: { width: 1366, height: 900 } }], ["phone", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    const ctx = await browser.newContext({ ...opts, deviceScaleFactor: SHOTS ? 2 : 1 });
    const page = await ctx.newPage();
    const errs = [];
    page.on("pageerror", (e) => errs.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
    for (const p of seen) {
      await page.goto(BASE + p, { waitUntil: "networkidle" });
      check(await page.locator("h1").count() === 1, `${label} ${p}: one h1`);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(over <= 1, `${label} ${p}: no sideways scroll (${over}px)`);
      check(await page.locator("img:not([alt])").count() === 0, `${label} ${p}: images have alt text`);
      check(await page.locator('meta[property="og:image"]').count() === 1, `${label} ${p}: link-preview image tag`);
      const txt = (await page.content()).toLowerCase();
      check(!txt.includes("career hq") && !txt.includes("vault.json"), `${label} ${p}: no mention of the private area`);
      if (p.startsWith("/memos/") || p === "/models/") check(await page.locator(".katex").count() > 0, `${label} ${p}: formulas rendered`);
      const fontOk = await page.evaluate(() => document.fonts.check('16px "Newsreader"') && document.fonts.check('16px "Plex"'));
      check(fontOk, `${label} ${p}: brand fonts loaded`);
      if (SHOTS && ["/", "/memos/", "/memos/are.html", "/experience/", "/resume/", "/contact/", "/models/"].includes(p)) {
        await page.screenshot({ path: path.join(SHOTS, `site-${label}-${p.replace(/\W+/g, "_").replace(/^_|_$/g, "") || "home"}.png`), fullPage: false });
      }
    }
    if (label === "phone") {
      await page.goto(BASE + "/", { waitUntil: "networkidle" });
      await page.click(".menu-btn");
      check(await page.isVisible("#nav a[href='/resume/']"), "phone: menu opens with all sections");
    }
    // contact form builds a mailto link
    await page.goto(BASE + "/contact/", { waitUntil: "networkidle" });
    check(/^mailto:.+@.+/.test(await page.getAttribute("#em", "href")), `${label}: email link is assembled`);
    await page.fill("#cf [name=n]", "Test Recruiter");
    await page.fill("#cf [name=m]", "Hello");
    await page.evaluate(() => { document.getElementById("cf-link").addEventListener("click", (e) => e.preventDefault()); });
    await page.click("#cf button[type=submit]");
    const mail = await page.getAttribute("#cf-link", "href");
    check(/^mailto:.+\?subject=Hello%20from%20Test%20Recruiter&body=Hello/.test(mail), `${label}: contact form builds the email (${mail.slice(0, 60)})`);
    check(errs.length === 0, `${label}: no console errors (${errs.slice(0, 3).join(" | ")})`);
    await ctx.close();
    console.log(`  ok  ${label}: ${seen.size} pages checked`);
  }
  await browser.close();
  console.log(`\n${passes} checks passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
