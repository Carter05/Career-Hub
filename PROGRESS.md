# Alton Capital: progress log

Read this first in a new session. Branch: `alton-capital` (main = the old static site, still live until Research is ready).
Rules: see CLAUDE.md (Ground rules + "Alton Capital rules").

## How the data flows
Excel model (`models/research/*.xlsx`, copied from Drive folder "Valuation Workbooks")
→ `npm run export-models` (lib/extract.ts reads cells by row label + column header, never fixed addresses)
→ `data/companies/<ticker>.json` (`model` = numbers from Excel; `narrative` = hand-written words, no numbers)
→ Research pages. `npm run build` runs `check-models` first: any JSON number ≠ Excel (or master check FALSE) fails the deploy.

## Phase 1: data foundation (DONE, 2026-12-25)
- [x] Next.js 16 + TypeScript + Tailwind 4 scaffold (`app/`), vercel.json → framework nextjs
- [x] `lib/xlsx.ts`: tiny xlsx reader (fflate + fast-xml-parser) that reads Excel's saved values (exceljs crashed on charts; SheetJS CDN blocked)
- [x] `lib/extract.ts` + `scripts/export_models.ts`: public and private layouts; NVDA, UBER, SPCX, UCY exported, all master checks TRUE
- [x] `data/coverage.json`: the coverage list (status idea → researching → modelled → published)
- [x] `npm run add-company TICKER [-- --private] [-- --name "..."]`: template copy + JSON skeleton + checklist (from the template's Setup sheet)
- [x] Prices: `lib/prices.ts` (Tiingo → nightly snapshot `data/prices/` → the model's own closes), `app/api/prices` (1-day cache),
      `.github/workflows/price-snapshot.yml` (weekdays 23:40 UTC, calls the live /api/prices so no key in GitHub)
- [x] Tests (`npm test`, 22 pass): parity (re-export = JSON, fixed-address spot checks, tamper check), add-company end to end, price fallbacks + key-in-header
- [ ] OWNER: sign up at tiingo.com (free), add `TIINGO_API_KEY` in Vercel (Production + Preview). Until then prices fall back to the model's closes.

## Phase 2: Research (NEXT)
Light theme (navy/ivory/claret, Newsreader + IBM Plex Sans). Home; company page (header, thesis, overview, drivers, valuation:
DCF scenarios, comps, football field, sensitivities, implied exit multiple, reverse DCF [computed, labelled]; risks/catalysts,
change my mind; downloads; sources); private variant for UCY; credit memo section (port the 5 memos; NOT the FA demo);
redirects from old URLs (/memos/*.html, /resume/, downloads/*). Print CSS + 1-page tear sheet PDF.
Research shows the dated model price (Tiingo free tier = personal use); live prices only in Terminal.

## Phase 3: Terminal / Phase 4: polish: see the original brief in CLAUDE.md "Alton Capital rules".

## Open questions for the owner
- Cover of NVIDIA model says "Author holds NVIDIA shares". This is a disclosure line, not a position size; kept as written. Remove it from the workbook if you'd rather not publish it.
- Graduation April 2027 (site) vs April 2028 (CPA plan)?
- Workbooks are public downloads (default yes, you asked for model downloads). Some inputs come from Bigdata.com / data providers.
