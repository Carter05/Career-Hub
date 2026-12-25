# Career Hub: `career-site` (PUBLIC)

Public portfolio website for an Honours Economics student at Wilfrid Laurier University
(graduating April 2027), working as a Financial Analyst / Underwriter in surety.
Companion private repo: `career-tools`.

## Ground rules (non-negotiable)

1. **Real, linked sources only.** Every number and fact must come from a real, linked source
   (company filings on SEC EDGAR / SEDAR+ / official investor sites, central-bank sites, official
   industry bodies). Never invent figures, quotes or news. If something cannot be verified, say
   "Not verified" plainly instead of guessing.
2. **Confidentiality.** No client or employer data ever goes into the public site or any GitHub
   repo. Client files stay in the local `private/` folder, which is listed in `.gitignore`.
   Before every commit, run `git status` and confirm nothing from `private/` is staged.
3. **Formulas.** Render all formulas with KaTeX on web pages; in Excel, show them as real
   cell formulas (never pasted values).
4. **Design.** Clean, professional, "expensive" design everywhere: restrained palette
   (ink navy, warm off-white, one brass accent), serif display type + clean sans body,
   generous whitespace, no clip-art, no emoji in UI.
5. **Globe & Mind.** Never modify, copy or redeploy the Globe & Mind app or its repos
   (`Carter05/globe-and-mind`, `Carter05/Globe-Mind`). The website only links to its existing
   Vercel URL with a short description and a screenshot.
6. **Explain in plain English.** The owner is a beginner: every step is explained simply.
7. **After each step:** commit, push, and update the Status section at the bottom of this file.

## Alton Capital rules (owner's hard rules, 2026-12-25)
- Never modify, copy or redeploy Globe & Mind or its repos; linking is fine.
- No client or employer data, ever. The FA template auto-filler and anything from the employer stay OUT (so does `fa-demo-aecon-2025.xlsx`).
- API keys only in Vercel environment variables, used server-side (`TIINGO_API_KEY`). Never in browser code or the repo.
- Personal positions/holdings: on the device only (localStorage), never in the repo or on a server.
- Free tiers only. Work in phases; commit + push after each; keep PROGRESS.md current.
- Every Research number comes from the Excel model via `npm run export-models`; never type numbers into JSON or pages.
  Words go in the JSON `narrative` section. Computed extras (e.g. reverse DCF) are labelled "computed, not in the model".

## Layout
- Alton Capital (branch `alton-capital`, Next.js): `app/(site)/` Research pages, `app/terminal/` Terminal, `app/api/prices`; `lib/` (xlsx reader, extractor, coverage, prices, brand);
  `data/coverage.json` + `data/companies/*.json` + `data/terminal/` (geo, macro, predictions); `models/research/` (valuation workbooks + templates); `tests/` (vitest); PROGRESS.md.
- Old static site (still what main serves): `npm run legacy:build`.
- `data/` raw figures per company (JSON) with a source URL on every figure.
- `scripts/` Python that fetches filings, recalculates every ratio, and builds the HTML.
- `site/` the generated static website (this is what Vercel serves).
- `models/` Excel models (also copied to `site/downloads/`).

## Status
(updated after every step, see bottom)

### Status: last updated 2026-12-04 (career system)
- [x] Step 0: setup. Companies: Aecon (ARE), Granite (GVA), Sterling (STRL), CN (CNI), NVIDIA (NVDA).
  LinkedIn: placeholder in `src/config.json`. Market summary: Sundays 12:00 PM America/Toronto.
  GitHub: this folder pushes to `Carter05/Career-Hub` (public); `career-tools` pushes to
  `Carter05/Career-Tools` (private). Both pushed 2026-12-04. (In cloud sessions the clone path is
  `/home/user/career-hub`.)
- [x] Step 1: credit memos. `python3 scripts/fetch_sec.py && python3 scripts/aecon_data.py && python3 scripts/build_site.py && python3 scripts/verify.py`
  (36 source quotes verified, 105 ratios cross-checked).
- [x] Step 2: Excel models (GVA, STRL). `python3 scripts/build_models.py && python3 scripts/audit_models.py && python3 scripts/model_summaries.py`
  Audit: Clean (0 critical/warn/info). Report: models/audit-report.md. Risk-free = Fed H.15 10y 5.07% (Dec 2, 2026); prices = Bigdata.com Dec 3, 2026 close.
- [x] Step 3: /fa-fill skill lives in career-tools. Public demo (Aecon 2025, public data) at
  `downloads/fa-demo-aecon-2025.xlsx` (copied into `site/downloads/` by build_site.py), summary in `content/fa_demo.json`.
- [x] Step 4: interview app + /mock-interview live in career-tools.
- [x] Step 5: weekly market summary runs from career-tools (Sundays). It drafts notes into `content/notes/`
  with `approved: false`; build_site.py only publishes notes with `approved: true`. Draft waiting: 2026-12-04.
- [x] Step 6: website LIVE at https://carter-alton-portfolio.vercel.app (Vercel project `carter-alton-portfolio`,
  connected to this GitHub repo: every push to main redeploys automatically). `vercel.json` sets
  `"outputDirectory": "site"` (Vercel runs `npm run build` = scripts/build_site.py). `site_url` in src/config.json
  is the live address (used by LinkedIn link previews). Live Playwright check: 11 pages x phone/desktop, no issues.
  Network: the Career Hub environment allows carter-alton-portfolio.vercel.app for live tests.
  Interview app NOT yet deployed (private): needs the Vercel API token to work, or a separate protected project.
- [x] Step 7: Playwright: 11 pages × phone/desktop, no issues (h1, overflow, alt text, og tags, KaTeX, broken links).
  Spot check: `python3 scripts/recheck_numbers.py` → VERIFICATION.md, 10/10 found in original filings.
  Privacy scan: no private/, raw/, .env, secrets or personal email in either repo or its history. HOW-TO-USE.md written.
- [x] Career system, Step 1-2: new identity + complete public portfolio. Wordmark "Carter Alton"; navy #14284B / ivory #FAF7F0 /
  claret #8C2A1F; Newsreader + IBM Plex Sans; annual-report tables. Pages: Home, About, Experience, Credit Memos, Models, Projects,
  Market Notes, Resume (+ one-page PDF in downloads/), Contact (email approved by owner; mailto form). Copy in src/config.json and
  content/resume.json (employer anonymised). `node scripts/make_assets.js` redraws link previews + resume PDF.
- [x] Step 4: `npm run build` = build_site.py && site_check.py (offline gate on every Vercel deploy). /update-site skill lives in
  Career-Tools and edits this repo only with the owner's approval. HOW-TO-UPDATE.md written.
- [x] Step 5: deployed (main = e1a0f5c+). Live click-test `node scripts/test_site.js <url>`: 14 pages + 4 downloads, phone + desktop,
  207 checks pass. Private-text scan of the public build: clean (Career-Tools `node hq/check.mjs`).
  Open: LinkedIn URL still empty in src/config.json; resume experience has no start date (owner to supply).
- [x] Alton Capital Phase 1 (branch `alton-capital`, 2026-12-25): data foundation. `npm run export-models`, `npm run check-models`
  (runs in `npm run build`), `npm run add-company`, `npm test` (22 pass). Details and next steps: PROGRESS.md.
- [x] Alton Capital Phase 2 (branch `alton-capital`): Research site. `npm run dev` / `npm run build` (check-models → prepare_public → next build);
  `npm run tearsheets -- <url>` after any model change. 32 tests pass. Details: PROGRESS.md.
- [x] Alton Capital Phase 3 (branch `alton-capital`): Terminal at /terminal/ (noindex). After `npm run export-models`, also run
  `npm run log-predictions` (and `npm run tearsheets -- <url>`). 42 tests pass. Details: PROGRESS.md.
