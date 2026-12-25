import type { Metadata } from "next";
import { terminalData, catalystsOf, weeklyNotes } from "@/lib/terminal";
import { money, pct, longDate } from "@/lib/format";
import { Panel, Chg, SC } from "./components/bits";
import { Watchlist, type WatchRow } from "./components/Watchlist";
import { Countdown } from "./components/Countdown";

export const metadata: Metadata = { title: "Overview" };

/** Diverging fill around 0% upside: bear colour below, bull colour above, grey at the middle. The number is always printed too. */
function heat(up: number) {
  const t = Math.max(-1, Math.min(1, up));
  const mix = (a: string, b: string, k: number) => {
    const pa = a.match(/\w\w/g)!.map((x) => parseInt(x, 16)), pb = b.match(/\w\w/g)!.map((x) => parseInt(x, 16));
    return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * k)).join(",")})`;
  };
  const mid = "1B2540";
  return t >= 0 ? mix(mid, SC.bull.slice(1), Math.sqrt(t) * 0.75) : mix(mid, SC.bear.slice(1), Math.sqrt(-t) * 0.75);
}

export default function Overview() {
  const { publics, privates } = terminalData();
  const rows: WatchRow[] = publics.map((c) => ({
    ticker: c.ticker, name: c.name, currency: c.currency, price: c.price, priceDate: c.priceDate, source: "model",
    change1d: c.change1d, change1m: c.change1m, changeYtd: c.changeYtd, spark: c.bars.slice(-90).map((b) => b.close),
    fair: { bear: c.fair.bear, base: c.fair.base, bull: c.fair.bull }, rating: c.rating,
  }));
  const today = new Date().toISOString().slice(0, 10); // build date: the site rebuilds every weekday with the price snapshot
  const cats = catalystsOf(publics).filter((c) => c.date >= today).slice(0, 6);
  const notes = weeklyNotes();

  return (
    <div className="grid gap-4">
      <div className="ticker-tape panel !rounded-md py-1.5" aria-hidden>
        <div className="mono text-[12px]">
          {[...publics, ...publics].map((c, i) => (
            <span key={i}><b>{c.ticker}</b> {money(c.price, c.currency)} <Chg v={c.change1d} /> <span className="dim">FV</span> {money(c.fair.base, c.currency, 0)}</span>
          ))}
        </div>
      </div>

      <Panel title="Watchlist" right={<span className="dim mono text-[11px]"><kbd>j</kbd> <kbd>k</kbd> move · <kbd>Enter</kbd> open</span>}>
        <Watchlist initial={rows} />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Panel title="Fair-value heatmap" right={<span className="dim text-[11.5px]">Colour = upside to base DCF</span>}>
          <div className="grid grid-cols-2 gap-1.5 p-3 sm:grid-cols-4">
            {publics.map((c) => (
              <a key={c.ticker} href={`/terminal/${c.ticker.toLowerCase()}/`} className="rounded-md p-3 transition hover:brightness-125"
                style={{ background: heat(c.upside), minHeight: 108 }} title={`${c.name}: price ${money(c.price, c.currency)}, base DCF ${money(c.fair.base, c.currency)}`}>
                <div className="mono text-[15px] font-semibold">{c.ticker}</div>
                <div className="mono mt-3 text-[20px]">{pct(c.upside, 0, true)}</div>
                <div className="mono text-[11px] opacity-80">1D <Chg v={c.change1d} /></div>
              </a>
            ))}
            {privates.map((p) => (
              <a key={p.ticker} href={`/terminal/${p.ticker.toLowerCase()}/`} className="rounded-md border border-dashed p-3" style={{ borderColor: "var(--t-line)", minHeight: 108 }}
                title="Private company: no market price, so no upside">
                <div className="mono text-[15px] font-semibold">{p.ticker}</div>
                <div className="mono mt-3 text-[14px]">{p.currency}{Math.round(p.equity.mid).toLocaleString("en-US")}k</div>
                <div className="text-[11px] muted">private · equity value</div>
              </a>
            ))}
          </div>
          <p className="px-3 pb-3 text-[11.5px] dim">Rust = price above the base DCF value (downside); teal = below it (upside). Prices are model closes until live data is switched on.</p>
        </Panel>

        <Panel title="Next events" right={<a href="/terminal/calendar/" className="text-[11.5px]" style={{ color: "var(--t-cyan)" }}>Calendar →</a>}>
          <ul className="divide-y" style={{ borderColor: "var(--t-line)" }}>
            {cats.map((c) => (
              <li key={c.ticker + c.event} className="flex items-center justify-between gap-3 px-4 py-2.5" style={{ borderColor: "#142039" }}>
                <div className="min-w-0"><div className="truncate"><b className="mono mr-2">{c.ticker}</b>{c.event}</div>
                  <div className="mono text-[11px] dim">{longDate(c.date)}{c.earnings ? " · earnings" : ""}</div></div>
                <Countdown date={c.date} compact />
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Weekly market summary">
          <div className="p-4 text-[13.5px]">
            {notes.length ? notes.slice(0, 2).map((n) => (
              <a key={n.slug} href="/notes/" className="block py-1.5"><div className="font-medium">{n.title}</div><div className="muted">{n.date} · {n.summary}</div></a>
            )) : (
              <p className="muted">No approved summary yet. Weekly drafts are written on Sundays and appear here once you set <span className="mono">approved: true</span> in the note.
                Published notes live on <a href="/notes/" style={{ color: "var(--t-cyan)" }}>Market Notes</a>.</p>
            )}
          </div>
        </Panel>
        <Panel title="Model status">
          <table className="tt"><thead><tr><th>Company</th><th>Model date</th><th>Base DCF</th><th>Range</th></tr></thead>
            <tbody>
              {publics.map((c) => <tr key={c.ticker}><td>{c.ticker}</td><td>{longDate(c.asOf)}</td><td>{money(c.fair.base, c.currency)}</td><td className="muted">{money(c.fair.low, c.currency, 0)}–{money(c.fair.high, c.currency, 0)}</td></tr>)}
              {privates.map((p) => <tr key={p.ticker}><td>{p.ticker}</td><td>{longDate(p.asOf)}</td><td>{p.currency}{Math.round(p.equity.mid).toLocaleString("en-US")}k</td><td className="muted">{Math.round(p.equity.low).toLocaleString("en-US")}–{Math.round(p.equity.high).toLocaleString("en-US")}k</td></tr>)}
            </tbody>
          </table>
        </Panel>
      </div>
    </div>
  );
}
