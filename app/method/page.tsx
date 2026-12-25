import type { Metadata } from "next";
import Link from "next/link";
import { TeX } from "@/app/components/Math";
import { Section } from "@/app/components/ui";

export const metadata: Metadata = { title: "Method", description: "How every Alton Capital valuation is built and checked: sourced inputs, three-case DCF, cross-checks, reverse DCF, and a build that fails if any page number differs from its model." };

export default function MethodPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 pt-14 sm:px-8">
      <link rel="stylesheet" href="/assets/katex/katex.min.css" />
      <p className="kicker">Method</p>
      <h1 className="mt-2 text-[2.6rem] sm:text-[3.2rem]">How each valuation is built, and how it is checked</h1>
      <p className="mt-5 text-[1.08rem] text-ink/85">Every company uses the same workbook template, so the structure, conventions and checks are identical across coverage. The web pages never compute a valuation themselves: they read the finished numbers out of the workbook.</p>

      <Section id="inputs" title="1. Inputs, each with a source">
        <p>All drivers live on one Inputs sheet. Each row is marked <em>Fact</em> (with a numbered source: a filing, a central bank, an exchange) or <em>Est.</em> (my estimate). Anything that could not be confirmed is flagged “Not verified” rather than guessed.</p>
      </Section>

      <Section id="dcf" title="2. Discounted cash flow, three cases">
        <p>Unlevered free cash flow for each forecast year:</p>
        <TeX block>{String.raw`\text{UFCF}_t = \text{EBIT}_t\,(1-\tau) + \text{D\&A}_t - \text{Capex}_t - \Delta\text{NWC}_t`}</TeX>
        <p>discounted at the weighted average cost of capital, with the cost of equity from the CAPM and a bottom-up beta:</p>
        <TeX block>{String.raw`\text{WACC} = \tfrac{E}{D+E}\,\big(r_f + \beta\,\text{ERP}\big) + \tfrac{D}{D+E}\,r_d\,(1-\tau)`}</TeX>
        <p>The lead value uses a perpetuity-growth terminal value (with mid-year discounting); an exit-multiple terminal value is the check:</p>
        <TeX block>{String.raw`\text{TV}_{\text{perp}} = \frac{\text{UFCF}_{N}\,(1+g)}{\text{WACC}-g} \qquad \text{TV}_{\text{exit}} = \text{EBITDA}_N \times m`}</TeX>
        <p>Enterprise value becomes value per share through the equity bridge: less debt, leases, minority interest and preferred equity; plus cash and non-operating assets; divided by diluted shares. Bear, base and bull each have their own forecast and story; the base case is the headline.</p>
      </Section>

      <Section id="checks" title="3. Cross-checks">
        <ul className="list-disc space-y-1.5 pl-5">
          <li><strong>Implied exit multiple:</strong> the EV/EBITDA the perpetuity terminal value is worth, compared with peers.</li>
          <li><strong>Trading comparables:</strong> peer NTM multiples (25th, median, 75th percentile) applied to consensus NTM revenue, EBITDA and EPS.</li>
          <li><strong>Street targets</strong> and a <strong>statistical range</strong> from historical volatility.</li>
          <li><strong>Sensitivities:</strong> WACC against terminal growth and exit multiple, and the main operating drivers.</li>
        </ul>
      </Section>

      <Section id="reverse" title="4. Reverse DCF: what the price assumes">
        <p>Holding the model&apos;s discount factors, terminal-value multiple and equity bridge fixed, solve for the cash flows that make the DCF equal the market price. Two readings: the share <TeX>{String.raw`s`}</TeX> of the base case&apos;s cash flows the price pays for, and the constant growth rate <TeX>{String.raw`g^{*}`}</TeX> from the year before the forecast:</p>
        <TeX block>{String.raw`P\cdot n - \text{Bridge} = \text{PV}_{\text{stub}} + \sum_{t=1}^{N} \text{UFCF}_0 (1+g^{*})^{t}\,\text{DF}_t + \text{UFCF}_0(1+g^{*})^{N}\,k`}</TeX>
        <p className="note">This is the one calculation the website does itself. It is labelled “Computed, not in the model” wherever it appears, and a test proves that with the model&apos;s own cash flows it reproduces the workbook&apos;s enterprise value exactly.</p>
      </Section>

      <Section id="private" title="5. Private companies">
        <p>With no share price or public accounts, revenue is triangulated from independent public evidence (listings, headcount, market share, an observed run-rate). Equity value blends trading comparables, precedent transactions and a multiple of seller&apos;s discretionary earnings. Listed-peer multiples are reduced by a size discount and a discount for lack of marketability (DLOM):</p>
        <TeX block>{String.raw`\text{Equity}_{\text{comps}} = \big(\text{EBITDA}\times m_{\text{peer}}\,(1-d_{\text{size}}) - \text{Net debt}\big)\,(1-\text{DLOM})`}</TeX>
      </Section>

      <Section id="integrity" title="6. Integrity: the site cannot drift from the models">
        <p>A script reads every number out of each workbook (by row and column labels, never fixed cell addresses) into a data file. Before each deploy, the build re-reads the workbooks and compares them number by number; if anything differs, or a workbook&apos;s own master check is false, the site is not published. Prices on Research pages are the closes on each model&apos;s valuation date, shown with that date.</p>
        <p className="mt-3"><Link href="/">Back to coverage</Link></p>
      </Section>
    </div>
  );
}
