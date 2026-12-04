# How to use Career Hub

Two repos work together:

| Repo | Visibility | What's in it |
|---|---|---|
| `Carter05/Career-Hub` (folder `career-site`) | **Public** | The website: credit memos, Excel models, projects, market notes |
| `Carter05/Career-Tools` (folder `career-tools`) | **Private** | `/fa-fill`, `/mock-interview`, the interview app, weekly market summaries |

The easiest way to do any of the jobs below is to open a Claude Code session with both repos and ask in
plain words, for example *"add a credit memo for Bird Construction"*. Claude reads `CLAUDE.md` in each
repo, which holds the ground rules (real linked sources only, nothing confidential, KaTeX formulas)
and the Status checklist. The steps below are what happens underneath, so you can check it.

---

## 1. Add a new credit memo (career-site)

1. **US company (files with the SEC):** add it to `COMPANIES` in `scripts/fetch_sec.py` with its CIK
   (look it up on [SEC EDGAR company search](https://www.sec.gov/edgar/searchedgar/companysearch)).
   Run `python3 scripts/fetch_sec.py`. Every figure is saved in `data/<ticker>.json` with the exact filing link.
   **Canadian company (SEDAR+ / annual report PDF):** copy `scripts/aecon_data.py`, type each figure
   from the audited statements, and record the **PDF page** for every number.
2. **Write the words** in `scripts/narrative.py` (overview, red flags, auditor, related parties, 3 Cs,
   recommendation). Every factual sentence gets a `c(url, "exact quote", page)` citation, and the quote must
   be copied exactly from the source.
3. Build and check:
   ```bash
   python3 scripts/build_site.py && python3 scripts/verify.py
   ```
   `verify.py` must say **ALL CHECKS PASSED**. It re-finds every quote in its source and recalculates
   every ratio a second way. Optional spot check: `python3 scripts/recheck_numbers.py`.
4. Commit and push (see section 6), then deploy (section 5).

Ratios are never typed by hand. They are always recalculated in `scripts/ratios.py` from the raw figures.

## 2. Run `/fa-fill` on a client's statements (career-tools, PRIVATE)

1. **One time only:** put your blank FA template in `career-tools/private/` (for example
   `private/FA-template.xlsx`). The first run will propose a mapping of your template rows and ask you to confirm it.
2. Put the client's audited statement PDF in `career-tools/private/` too. **Never anywhere else.**
3. In Claude Code (inside `career-tools`), type:
   ```
   /fa-fill private/<client-statements>.pdf
   ```
4. Claude reads the statements (any language, IFRS or US GAAP), maps every line, applies the standard
   adjustments (10% of receivables, 50% of inventory, deduct goodwill, intangibles, deferred tax assets and
   related-party receivables) and back-solves so net income ties. Every total is a visible Excel formula.
5. Open the file it names in `private/out/`. **Go to the Review sheet first.** Every uncertain line is listed
   with its PDF page. Make your call in the "Your decision" column, or change the yellow "Map to" cell on
   Source Lines. Ask Claude to re-run with your decisions.
6. Nothing in `private/` is ever committed (it's in `.gitignore`). Claude checks `git status` before every commit.

## 3. Practise interviews

**The app (phone and computer):**
- Open the private app link (see Status in `career-tools/CLAUDE.md`). Sign in with your Vercel account when asked.
- **Install it:** iPhone: Safari → Share → *Add to Home Screen*. Android/Chrome/Edge: the *Install app* button at the
  top, or the install icon in the address bar.
- **Daily:** Home → *Start today's review* (spaced repetition: rate each card Again/Hard/Good/Easy and the app
  schedules it). Keyboard: Space shows the answer, 1–4 grade it.
- **Before an interview:** Companies → pick the employer → *Practise questions*. Then a *Timed quiz*, then the *Mistake log*.
- **Story bank:** Stories → *New story*. The app asks you questions (Situation, Task, Action, Result) and you
  answer in your own words. It never writes your stories. Aim for 8 to 10, covering teamwork, mistake, pressure and analysis.
- **Backups:** your progress and stories live only in that browser. Progress → *Export backup* now and then.
  Do not commit the backup file. If you want Claude to use your stories, drop the backup in `career-tools/private/`.
- **Add an employer you're interviewing with:** ask Claude to add a credit memo for that company (section 1).
  The app's company page is built from the memo automatically when the app is rebuilt.

**`/mock-interview` (in Claude Code, inside `career-tools`):**
```
/mock-interview surety 6 mixed
```
(role: `surety`, `credit` or `ib`; number of questions; `mixed`, `technical` or `behavioural`). Claude asks one
question at a time, waits for you, scores you out of 5, and shows a stronger version built only from your
own facts. Gaps are marked like **[add the real number]**, never invented.

**Rebuild the app** after adding questions (`interview-app/src/questions.py`) or memos:
```bash
cd interview-app && npm install && python3 build.py
```

## 4. Approve a market note (weekly)

1. Every Sunday at about 11:40 AM ET, the scheduled task "Weekly market summary" writes
   `career-tools/market/<date>-weekly-summary.md`, adds its 3 talking points to the interview app, and
   **drafts** a short public note in `career-site/content/notes/<date>-*.md` with `approved: false`. You get a
   phone notification when it's done.
2. Read the draft. Check that every link opens and supports the sentence next to it.
3. To publish: change `approved: false` to `approved: true` (or tell Claude *"approve this week's market note"*), then:
   ```bash
   python3 scripts/build_site.py && python3 scripts/verify.py
   ```
   and commit, push and deploy. Drafts with `approved: false` are never put on the website.
4. To change the time or pause it: claude.ai → Scheduled tasks → "Weekly market summary", or ask Claude.

## 5. Deploy

**Public website:** nothing to do. The site (https://carter-alton-portfolio.vercel.app) is connected to the
`Career-Hub` GitHub repo, so every `git push` deploys it automatically (`vercel.json` tells Vercel to serve `site/`).
Check progress on the commit in GitHub or in your Vercel dashboard.

```bash
# private interview app (from career-site; protected by Vercel Authentication)
python3 scripts/deploy_vercel.py --dir ../career-tools/interview-app/dist --name career-interview-prep --private
```
If the website address ever changes, update `src/config.json` → `site_url` (used for LinkedIn link previews).

## 6. Save your work (commit and push)

```bash
git status            # nothing under private/ may appear
git add -A && git commit -m "what changed" && git push
```
Then tick the step in the Status section at the bottom of that repo's `CLAUDE.md`.
