import type { Metadata } from "next";
import { terminalData, catalystsOf } from "@/lib/terminal";
import { longDate } from "@/lib/format";
import { Panel } from "../components/bits";
import { Countdown } from "../components/Countdown";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage() {
  const { publics } = terminalData();
  const all = catalystsOf(publics);
  const asOf = publics[0]?.asOf ?? "";
  const earnings = all.filter((c) => c.earnings);
  const months = [...new Set(all.map((c) => c.date.slice(0, 7)))];
  return (
    <div className="grid gap-4">
      <Panel title="Earnings countdown">
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {earnings.map((e) => (
            <div key={e.ticker + e.date} className="rounded-lg border p-4" style={{ borderColor: "var(--t-line)", background: "#08101F" }}>
              <div className="mono text-[12px] dim">{e.ticker} · {longDate(e.date)}</div>
              <div className="mt-1 text-[14px]">{e.event}</div>
              <div className="mt-3 text-[22px]"><Countdown date={e.date} /></div>
            </div>
          ))}
        </div>
        <p className="px-4 pb-4 text-[11.5px] dim">Dates come from each model&apos;s catalyst list (as of {longDate(asOf)}); companies confirm exact times nearer the day, so the countdown runs to the start of the date, Toronto time.</p>
      </Panel>
      <Panel title="All catalysts by month">
        {months.map((m) => (
          <div key={m} className="border-b px-4 py-3" style={{ borderColor: "#142039" }}>
            <div className="mono text-[11px] uppercase tracking-[.14em]" style={{ color: "var(--t-cyan)" }}>{new Date(m + "-01T12:00:00Z").toLocaleDateString("en-CA", { month: "long", year: "numeric" })}</div>
            <ul className="mt-1">
              {all.filter((c) => c.date.startsWith(m)).map((c) => (
                <li key={c.ticker + c.event} className="flex items-baseline justify-between gap-4 py-1 text-[13px]">
                  <span><span className="mono mr-2 dim">{c.date.slice(8)}</span><b className="mono mr-2">{c.ticker}</b>{c.event}{c.date < asOf ? <span className="dim"> (before model date)</span> : null}</span>
                  <Countdown date={c.date} compact />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Panel>
    </div>
  );
}
