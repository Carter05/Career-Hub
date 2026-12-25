"use client";
// "My positions": stored ONLY in this browser (localStorage). Nothing is sent to a server or written to the repo.
import { useEffect, useState } from "react";
import { money, pct } from "@/lib/format";

type Pos = { id: string; ticker: string; shares: number; cost: number };
const KEY = "alton.positions.v1";
export type Quote = { ticker: string; price: number; currency: string; date: string };

export function Positions({ quotes }: { quotes: Quote[] }) {
  const [rows, setRows] = useState<Pos[] | null>(null);
  const [form, setForm] = useState({ ticker: quotes[0]?.ticker ?? "", shares: "", cost: "" });
  const [msg, setMsg] = useState("");

  useEffect(() => { try { setRows(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { setRows([]); } }, []);
  const save = (r: Pos[]) => { setRows(r); localStorage.setItem(KEY, JSON.stringify(r)); };

  if (rows == null) return <p className="p-4 muted">Loading from this browser…</p>;
  const q = (t: string) => quotes.find((x) => x.ticker === t);
  const value = rows.reduce((s, r) => s + (q(r.ticker)?.price ?? 0) * r.shares, 0), cost = rows.reduce((s, r) => s + r.cost * r.shares, 0);

  return (
    <div>
      <form className="flex flex-wrap items-end gap-2 p-4" onSubmit={(e) => {
        e.preventDefault();
        const shares = Number(form.shares), c = Number(form.cost);
        if (!form.ticker || !(shares > 0) || !(c > 0)) { setMsg("Enter a ticker, a number of shares and a cost per share above zero."); return; }
        save([...rows, { id: crypto.randomUUID(), ticker: form.ticker, shares, cost: c }]); setForm({ ...form, shares: "", cost: "" }); setMsg("");
      }}>
        <label className="grid gap-1 text-[11px] dim">Ticker<select value={form.ticker} onChange={(e) => setForm({ ...form, ticker: e.target.value })}>{quotes.map((x) => <option key={x.ticker}>{x.ticker}</option>)}</select></label>
        <label className="grid gap-1 text-[11px] dim">Shares<input inputMode="decimal" value={form.shares} onChange={(e) => setForm({ ...form, shares: e.target.value })} className="w-28" /></label>
        <label className="grid gap-1 text-[11px] dim">Cost per share<input inputMode="decimal" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} className="w-32" /></label>
        <button className="btn" type="submit">Add</button>
        <span className="text-[12px] down" role="status">{msg}</span>
      </form>
      <div className="overflow-x-auto">
        <table className="tt min-w-[640px]"><thead><tr><th>Ticker</th><th>Shares</th><th>Cost</th><th>Price</th><th>Value</th><th>Gain</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const p = q(r.ticker), v = (p?.price ?? 0) * r.shares, g = p ? p.price / r.cost - 1 : null;
              return (
                <tr key={r.id}><td>{r.ticker}</td><td>{r.shares}</td><td>{money(r.cost, p?.currency)}</td><td>{p ? money(p.price, p.currency) : "–"}</td><td>{money(v, p?.currency)}</td>
                  <td className={g == null ? "" : g >= 0 ? "up" : "down"}>{g == null ? "–" : `${pct(g, 1, true)} (${money(v - r.cost * r.shares, p?.currency)})`}</td>
                  <td><button className="btn !py-0.5" onClick={() => save(rows.filter((x) => x.id !== r.id))} aria-label={`Remove ${r.ticker}`}>Remove</button></td></tr>
              );
            })}
            {!rows.length && <tr><td colSpan={7} className="!text-left muted">No positions. Anything you add stays in this browser only.</td></tr>}
            {rows.length > 0 && <tr><td><b>Total</b></td><td /><td /><td /><td><b>{money(value)}</b></td><td className={value >= cost ? "up" : "down"}>{pct(value / cost - 1, 1, true)}</td><td /></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2 p-4">
        <button className="btn" onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(rows, null, 1)], { type: "application/json" })); a.download = "my-positions.json"; a.click(); }}>Export to a file</button>
        <label className="btn">Import from a file<input type="file" accept="application/json" className="hidden" onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return;
          try { const d = JSON.parse(await f.text()); if (Array.isArray(d)) { save(d.filter((x) => x.ticker && x.shares > 0 && x.cost > 0).map((x) => ({ ...x, id: x.id ?? crypto.randomUUID() }))); setMsg(""); } }
          catch { setMsg("That file is not a positions export."); }
        }} /></label>
        <button className="btn" onClick={() => { if (confirm("Delete every position stored in this browser?")) save([]); }}>Clear all</button>
      </div>
    </div>
  );
}
