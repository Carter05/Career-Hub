import type { Metadata } from "next";
import { getOptionsChain } from "@/lib/options";
import { Panel } from "../components/bits";

export const metadata: Metadata = { title: "Options" };

export default async function OptionsPage() {
  const chain = await getOptionsChain("NVDA");
  return (
    <Panel title="Options">
      <div className="grid place-items-center gap-3 px-4 py-20 text-center">
        <div className="mono text-[11px] uppercase tracking-[.2em]" style={{ color: "var(--t-cyan)" }}>Coming soon</div>
        <p className="max-w-lg text-[14px] muted">Option chains, implied volatility and an implied-move gauge for earnings will appear here once a free data source is connected.
          The data hook is already in place (<span className="mono">lib/options.ts</span>){chain ? "" : "; it currently returns nothing"}.</p>
      </div>
    </Panel>
  );
}
