// Research home: who I am (owner-approved copy from src/config.json), coverage, method, downloads.
import Link from "next/link";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadCoverage, loadCompany, ROOT, type CompanyFile, type CoverageEntry } from "@/lib/coverage";
import { isPublic, isPrivate, headline } from "@/lib/research";
import { money, pct, mult, longDate } from "@/lib/format";
import { BRAND } from "@/lib/brand";

const config = () => JSON.parse(readFileSync(join(ROOT, "src/config.json"), "utf8")) as { name: string; headline: string; home_lede: string; globe_and_mind_url: string };
const credit = () => JSON.parse(readFileSync(join(ROOT, "data/credit.json"), "utf8")) as { memos: { ticker: string; name: string; verdict: string; url: string }[]; models: { ticker: string; company: string; file: string }[] };

function CoverageCard({ e, c }: { e: CoverageEntry; c: CompanyFile }) {
  if (isPublic(c)) {
    const h = headline(c);
    return (
      <Link href={`/research/${e.ticker.toLowerCase()}/`} className="group block border-t-2 border-ink pt-4 no-underline">
        <div className="flex items-baseline justify-between gap-3"><span className="serif text-[1.45rem] group-hover:text-claret">{c.name}</span><span className="text-[13px] text-muted">{c.model.profile.exchange}</span></div>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-[13px]">
          <div><dt className="text-muted">Base DCF</dt><dd className="serif text-[1.25rem] tabular-nums">{money(h.fairValue)}</dd></div>
          <div><dt className="text-muted">Price</dt><dd className="serif text-[1.25rem] tabular-nums">{money(h.price)}</dd></div>
          <div><dt className="text-muted">Upside · view</dt><dd className="serif text-[1.25rem] tabular-nums">{pct(h.upside, 0, true)} · {h.rating}</dd></div>
        </dl>
        <p className="mt-2 text-[14px] text-ink/80">{c.model.cover.headline}</p>
        <p className="note mt-1">Bear {money(h.bear)} · Bull {money(h.bull)} · as of {longDate(c.as_of)}</p>
      </Link>
    );
  }
  if (isPrivate(c)) {
    const [eq, ev] = c.model.summary.tiles;
    return (
      <Link href={`/research/${e.ticker.toLowerCase()}/`} className="group block border-t-2 border-ink pt-4 no-underline">
        <div className="flex items-baseline justify-between gap-3"><span className="serif text-[1.45rem] group-hover:text-claret">{c.name}</span><span className="text-[13px] text-muted">Private company</span></div>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-[13px]">
          <div><dt className="text-muted">Equity value</dt><dd className="serif text-[1.25rem] tabular-nums">{money(eq.value as number, c.model.profile.currency, 0)}k</dd></div>
          <div><dt className="text-muted">Range</dt><dd className="serif text-[1.25rem] tabular-nums">{String(c.model.summary.tiles[2].value)}</dd></div>
          <div><dt className="text-muted">EV / EBITDA</dt><dd className="serif text-[1.25rem] tabular-nums">{mult(ev.value as number)}</dd></div>
        </dl>
        <p className="mt-2 text-[14px] text-ink/80">Revenue triangulated four ways; DLOM and size discounts.</p>
        <p className="note mt-1">{c.model.profile.currency} thousands · as of {longDate(c.as_of)}</p>
      </Link>
    );
  }
  return null;
}

export default function Home() {
  const cfg = config();
  const cov = loadCoverage().companies;
  const published = cov.filter((e) => e.status === "published").map((e) => ({ e, c: loadCompany(e.ticker) })).filter((x): x is { e: CoverageEntry; c: CompanyFile } => !!x.c?.model);
  const pipeline = cov.filter((e) => e.status !== "published");
  const cr = credit();
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <section className="grid gap-10 pb-6 pt-14 lg:grid-cols-[3fr_2fr] lg:pt-20">
        <div>
          <p className="kicker">{BRAND.name} · Equity research by {cfg.name}</p>
          <h1 className="mt-3 text-[2.7rem] leading-[1.08] sm:text-[3.6rem]">Company valuations you can check, number by number.</h1>
          <p className="mt-6 max-w-2xl text-[1.1rem] text-ink/85">{cfg.home_lede}</p>
          <p className="mt-3 max-w-2xl text-ink/70">{cfg.headline}</p>
        </div>
        <aside className="self-end border-l-2 border-claret pl-6 text-[15px]">
          <p className="serif text-[1.2rem]">How to read this site</p>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-ink/85">
            <li>Each company page opens with the price, my fair-value range and the view.</li>
            <li>Every number links back to a sheet in a model you can download.</li>
            <li>The site refuses to publish if a number differs from its model.</li>
          </ol>
        </aside>
      </section>

      <section id="coverage" aria-labelledby="coverage-h" className="mt-12">
        <h2 id="coverage-h">Coverage</h2>
        <div className="mt-6 grid gap-x-10 gap-y-10 md:grid-cols-2">
          {published.map(({ e, c }) => <CoverageCard key={e.ticker} e={e} c={c} />)}
        </div>
        {pipeline.length > 0 && <p className="note mt-6">In progress: {pipeline.map((p) => `${p.name} (${p.status})`).join(", ")}.</p>}
      </section>

      <section id="method" aria-labelledby="method-h" className="mt-20 grid gap-10 border-t border-rule pt-10 lg:grid-cols-3">
        <div>
          <h2 id="method-h">Method</h2>
          <p className="mt-3 text-ink/85">Same structure for every company, so they can be compared. <Link href="/method/">Full method →</Link></p>
        </div>
        <ol className="space-y-4 text-[15px] lg:col-span-2 lg:grid lg:grid-cols-2 lg:gap-x-10 lg:space-y-0 lg:gap-y-5">
          {[
            ["Inputs with sources", "Every fact on the Inputs sheet carries a numbered source; estimates are marked as estimates."],
            ["Three cases", "Bear, base and bull forecasts, each with its own story, drive a perpetuity-growth DCF."],
            ["Cross-checks", "Exit-multiple DCF, trading comparables, street targets and a statistical price range."],
            ["Reverse DCF", "What growth the current price already assumes, so the debate is about the right number."],
          ].map(([t, d]) => <li key={t}><p className="font-medium">{t}</p><p className="text-ink/80">{d}</p></li>)}
        </ol>
      </section>

      <section id="downloads" aria-labelledby="downloads-h" className="mt-20 border-t border-rule pt-10">
        <h2 id="downloads-h">Download the models</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {published.map(({ e, c }) => (
            <li key={e.ticker} className="border border-rule bg-paper p-5">
              <a href={`/downloads/models/${c.model_file.split("/").pop()}`} className="serif text-[1.1rem]">{c.name}</a>
              <p className="note mt-1">{c.kind === "public" ? "DCF, comps, sensitivities, price projection" : "Revenue triangulation, comps, precedents, DLOM"} · .xlsx</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="credit-h" className="mt-20 grid gap-10 border-t border-rule pt-10 lg:grid-cols-[2fr_3fr]">
        <div>
          <h2 id="credit-h">Credit and modelling</h2>
          <p className="mt-3 text-ink/85">Surety-style credit memos on listed companies, and three-statement models, all from public filings.</p>
          <p className="mt-3"><Link href="/credit/">See the credit work →</Link></p>
        </div>
        <ul className="divide-y divide-rule border-y border-rule text-[15px]">
          {cr.memos.map((m) => <li key={m.ticker} className="flex justify-between gap-4 py-2.5"><a href={m.url}>{m.name}</a><span className="text-right text-muted">{m.verdict}</span></li>)}
        </ul>
      </section>

      <section className="mt-20 border-t border-rule pt-10">
        <h2>Elsewhere</h2>
        <div className="mt-5 grid items-center gap-8 md:grid-cols-[1fr_1.2fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/globe-and-mind.png" alt="Screenshot of the Globe & Mind app home screen" width={1280} height={800} loading="lazy" className="w-full border border-rule" />
          <div>
            <h3>Globe &amp; Mind</h3>
            <p className="mt-2 text-ink/85">My learning web app, live on Vercel.</p>
            <p className="mt-3"><a href={cfg.globe_and_mind_url} target="_blank" rel="noopener">Open Globe &amp; Mind (new tab)</a></p>
          </div>
        </div>
      </section>
    </div>
  );
}
