import type { Metadata } from "next";
import { terminalData } from "@/lib/terminal";
import { Panel } from "../components/bits";
import { Positions } from "../components/Positions";

export const metadata: Metadata = { title: "My positions" };

export default function PositionsPage() {
  const { publics } = terminalData();
  const quotes = publics.map((c) => ({ ticker: c.ticker, price: c.price, currency: c.currency, date: c.priceDate }));
  return (
    <Panel title="My positions" right={<span className="text-[11.5px]" style={{ color: "var(--t-amber)" }}>Stored on this device only</span>}>
      <p className="px-4 pt-4 text-[13px] muted">This list lives in your browser&apos;s local storage. It is never sent to a server, never saved in the website&apos;s code, and other people visiting the site cannot see it.
        Clearing your browser data deletes it, so use &ldquo;Export to a file&rdquo; to keep a copy. Prices are the model closes shown in the watchlist.</p>
      <Positions quotes={quotes} />
    </Panel>
  );
}
