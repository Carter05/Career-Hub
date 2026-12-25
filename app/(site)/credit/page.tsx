// Credit and modelling: the five surety-style credit memos (kept as their verified pages under /memos/) and the
// three-statement models. The FA template auto-filler demo is deliberately NOT here (owner's rule).
import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "@/lib/coverage";
import { money, pct } from "@/lib/format";
import { Section } from "@/app/components/ui";

export const metadata: Metadata = { title: "Credit and modelling", description: "Surety-style credit memos on listed companies and three-statement DCF models, every number from public filings." };

type Credit = {
  memos: { ticker: string; name: string; exchange: string; sector: string; framework: string; fy_label: string; verdict: string; reason: string; url: string }[];
  models: { ticker: string; company: string; file: string; summary: string; value_per_share: number; price: number; audit: string }[];
};

export default function CreditPage() {
  const cr: Credit = JSON.parse(readFileSync(join(ROOT, "data/credit.json"), "utf8"));
  return (
    <div className="mx-auto max-w-6xl px-5 pt-14 sm:px-8">
      <p className="kicker">Credit and modelling</p>
      <h1 className="mt-2 text-[2.6rem] sm:text-[3.2rem]">Reading balance sheets the way a surety does</h1>
      <p className="mt-5 max-w-3xl text-[1.08rem] text-ink/85">Each memo asks the underwriter&apos;s question: if this company failed halfway through a contract, what would be left? Figures come from SEC EDGAR and company filings; every ratio is recalculated and checked against a second, independent implementation, and quoted text is matched to the original filing before a page is built.</p>

      <Section id="memos" kicker="Credit memos" title="Five companies, one framework">
        <div className="overflow-x-auto">
          <table className="data">
            <thead><tr><th scope="col">Company</th><th scope="col" className="!text-left">Sector</th><th scope="col" className="!text-left">Year</th><th scope="col" className="!text-left">My recommendation</th></tr></thead>
            <tbody>
              {cr.memos.map((m) => (
                <tr key={m.ticker}>
                  <td><a href={m.url} className="font-medium">{m.name}</a><div className="note">{m.exchange} · {m.framework}</div></td>
                  <td className="!text-left">{m.sector}</td>
                  <td className="!text-left">{m.fy_label}</td>
                  <td className="!text-left"><span className="font-medium">{m.verdict}.</span> <span className="text-ink/80">{m.reason}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note mt-3">The 3 Cs and recommendations are my own analysis of public information, written for learning. They are not a credit decision or advice.</p>
      </Section>

      <Section id="models" kicker="Models" title="Three-statement models with a DCF">
        <div className="grid gap-8 md:grid-cols-2">
          {cr.models.map((m) => (
            <div key={m.ticker} className="border-t-2 border-ink pt-4">
              <h3>{m.company} ({m.ticker})</h3>
              <p className="mt-1 text-[14px] text-muted">Value per share {money(m.value_per_share)} vs price {money(m.price)} ({pct(m.value_per_share / m.price - 1, 0, true)}) · Audit: {m.audit}</p>
              <p className="mt-3 text-[15px] text-ink/85">{m.summary}</p>
              <p className="mt-3"><a href={`/downloads/${m.file}`}>Download the model (.xlsx)</a></p>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
