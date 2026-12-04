# How to update the public portfolio

Live site: https://carter-alton-portfolio.vercel.app. Every push to `main` redeploys it.

## The easy way

In a Claude Code session, type `/update-site` and a plain sentence (the skill lives in the private
`Career-Tools` repo, so open a session that has both repos):

- `/update-site add this to my resume: …`
- `/update-site approve this week's note`
- `/update-site change my About text: …`
- `/update-site my LinkedIn is https://www.linkedin.com/in/…`

Public changes are always shown to you first and published only after you say yes.

## Where the words live

| File | What it controls |
|---|---|
| `src/config.json` | name, email, LinkedIn, home-page headline, About paragraphs |
| `content/resume.json` | Experience, Resume and the resume PDF |
| `content/notes/*.md` | Market Notes (only notes with `approved: true` are published) |
| `content/models.json`, `content/fa_demo.json` | Models and Projects |
| `data/*.json` + `scripts/narrative.py` | Credit memos (every figure has its filing link) |

## Build and check (what Claude runs)

```bash
python3 scripts/build_site.py && python3 scripts/site_check.py
```

```bash
python3 scripts/verify.py
```

```bash
node scripts/make_assets.js && python3 scripts/build_site.py
```

```bash
node scripts/test_site.js https://carter-alton-portfolio.vercel.app
```

- `build_site.py` writes the pages; `site_check.py` stops a deploy if a page is missing, a link is
  broken, a placeholder slipped in, or anything private appears (Vercel runs both on every deploy).
- `verify.py` re-checks every quoted passage and ratio against the filings.
- `make_assets.js` redraws the link-preview images and the one-page resume PDF (run it after
  changing `resume.json` or a memo).
- `test_site.js` clicks through every page on the live site at phone and desktop size.

## Design rules

Navy, ivory and one claret accent; Newsreader for headings, IBM Plex Sans for text and figures;
tables set like an annual report (heavy top and bottom rules, hairlines, a source line). No
gradients, no emoji, no card grids. First person, plain sentences.

## Never

- Client or employer information, anywhere in this repo (it is public on GitHub).
- Unsourced numbers. If something can't be verified, the page says "Not verified".
