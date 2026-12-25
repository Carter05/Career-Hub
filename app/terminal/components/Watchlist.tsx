"use client";
// Watchlist: covered companies with sparkline, changes, fair-value gauge and upside. Keyboard: j/k to move, Enter to open.
// On load it asks /api/prices/ for fresher closes; if the live provider answers, prices and upside update in place.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { money, pct, longDate } from "@/lib/format";
import { Sparkline, Gauge, Chg } from "./bits";

export type WatchRow = {
  ticker: string; name: string; currency: string; price: number; priceDate: string; source: string;
  change1d: number | null; change1m: number | null; changeYtd: number | null; spark: number[];
  fair: { bear: number; base: number; bull: number }; rating: string;
};
type Bar = { date: string; close: number };

const after = (bars: Bar[], days: number) => {
  const last = bars.at(-1)!, cut = new Date(Date.parse(last.date) - days * 864e5).toISOString().slice(0, 10);
  const from = [...bars].reverse().find((b) => b.date <= cut);
  return from ? last.close / from.close - 1 : null;
};

export function Watchlist({ initial }: { initial: WatchRow[] }) {
  const [rows, setRows] = useState(initial);
  const [sel, setSel] = useState(0);
  const router = useRouter();

  useEffect(() => {
    let dead = false;
    fetch(`/api/prices/?tickers=${initial.map((r) => r.ticker).join(",")}&days=400`).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (dead || !j?.series) return;
      setRows((rs) => rs.map((r) => {
        const s = j.series.find((x: { ticker: string }) => x.ticker === r.ticker) as { source: string; as_of: string; bars: Bar[] } | undefined;
        if (!s || s.source !== "tiingo" || s.bars.length < 2 || s.as_of <= r.priceDate) return r;
        const b = s.bars, price = b.at(-1)!.close;
        const ys = b.find((x) => x.date >= `${s.as_of.slice(0, 4)}-01-01`);
        return { ...r, price, priceDate: s.as_of, source: "live", change1d: price / b.at(-2)!.close - 1, change1m: after(b, 30),
          changeYtd: ys ? price / ys.close - 1 : r.changeYtd, spark: b.slice(-90).map((x) => x.close) };
      }));
    }).catch(() => {});
    return () => { dead = true; };
  }, [initial]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName ?? "") || e.metaKey || e.ctrlKey) return;
      if (e.key === "j") setSel((s) => Math.min(s + 1, rows.length - 1));
      if (e.key === "k") setSel((s) => Math.max(s - 1, 0));
      if (e.key === "Enter" && document.activeElement === document.body) router.push(`/terminal/${rows[sel].ticker.toLowerCase()}/`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rows, sel, router]);

  return (
    <div className="overflow-x-auto">
      <table className="tt min-w-[860px]">
        <thead><tr><th>Ticker</th><th>Last</th><th>1D</th><th>1M</th><th>YTD</th><th className="!text-center">90 days</th><th className="!text-center">Price vs DCF bear · base · bull</th><th>Upside</th><th>Call</th></tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const up = r.fair.base / r.price - 1;
            return (
              <tr key={r.ticker} className={`cursor-pointer ${i === sel ? "sel" : ""}`} onClick={() => router.push(`/terminal/${r.ticker.toLowerCase()}/`)} onMouseEnter={() => setSel(i)}>
                <td><a href={`/terminal/${r.ticker.toLowerCase()}/`} className="font-semibold" style={{ color: i === sel ? "var(--t-cyan)" : undefined }}>{r.ticker}</a>
                  <div className="text-[11px] muted" style={{ fontFamily: "var(--font-sans)" }}>{r.name}</div></td>
                <td>{money(r.price, r.currency)}<div className="text-[10.5px] dim" title={r.source === "live" ? "Live provider" : "Close in the model; live prices start once the provider key is set"}>{r.source === "live" ? "live" : "model"} · {longDate(r.priceDate)}</div></td>
                <td><Chg v={r.change1d} /></td><td><Chg v={r.change1m} /></td><td><Chg v={r.changeYtd} /></td>
                <td className="!text-center"><Sparkline values={r.spark} label={`${r.ticker} 90-day price`} /></td>
                <td className="!text-center"><Gauge price={r.price} {...r.fair} cur={r.currency} /></td>
                <td className={up >= 0 ? "up" : "down"}>{pct(up, 1, true)}</td>
                <td><span className="tag">{r.rating}</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
