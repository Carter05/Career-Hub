"use client";
// Main price chart (TradingView lightweight-charts, Apache-2.0) with switchable overlays:
// DCF bear/base/bull lines, analyst target band, 52-week range and the Monte Carlo cone (5/25/50/75/95th percentiles, 1–24 months).
import { useEffect, useRef, useState } from "react";
import { createChart, LineSeries, AreaSeries, LineStyle, type IChartApi, type ISeriesApi, type IPriceLine, type Time } from "lightweight-charts";

type Bar = { date: string; close: number };
export type ChartProps = {
  ticker: string; currency: string; bars: Bar[];
  fair: { bear: number; base: number; bull: number };
  street: { low: number; median: number; high: number };
  hi52: number; lo52: number;
  cone: { months: number[]; p5: number[]; p25: number[]; p50: number[]; p75: number[]; p95: number[] };
};
const C = { bg: "#0B1220", grid: "#16223B", text: "#8494B8", line: "#DCE6FF", bear: "#F0604E", base: "#4F9DFF", bull: "#1DB98B", amber: "#F2B13C", cyan: "#22D3EE",
  // opaque cone fills (cyan blended over the panel colour) so layered areas show clean bands
  coneLight: "#0F2A3A", coneMid: "#134A5E" };
const OVERLAYS = [
  { key: "dcf", label: "DCF bear · base · bull" },
  { key: "street", label: "Analyst band" },
  { key: "range", label: "52-week range" },
  { key: "cone", label: "Monte Carlo cone" },
] as const;
type Key = (typeof OVERLAYS)[number]["key"];

const addMonths = (iso: string, n: number) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };

export function MainChart(p: ChartProps) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const price = useRef<ISeriesApi<"Line"> | null>(null);
  const lines = useRef<Partial<Record<Key, IPriceLine[]>>>({});
  const cone = useRef<ISeriesApi<"Area" | "Line">[]>([]);
  const [on, setOn] = useState<Record<Key, boolean>>({ dcf: true, street: false, range: false, cone: true });
  const [range, setRange] = useState<"6M" | "1Y" | "ALL">("ALL");

  useEffect(() => {
    if (!el.current) return;
    const ch = createChart(el.current, {
      autoSize: true, layout: { background: { color: C.bg }, textColor: C.text, fontFamily: "IBM Plex Mono, monospace", fontSize: 11, attributionLogo: true },
      grid: { vertLines: { visible: false }, horzLines: { color: C.grid } },
      rightPriceScale: { borderColor: C.grid }, timeScale: { borderColor: C.grid, rightOffset: 4 },
      crosshair: { vertLine: { color: "#22D3EE66", labelBackgroundColor: "#0E3A4A" }, horzLine: { color: "#22D3EE66", labelBackgroundColor: "#0E3A4A" } },
      localization: { priceFormatter: (v: number) => `${p.currency}${v.toFixed(2)}` },
    });
    chart.current = ch;
    price.current = ch.addSeries(LineSeries, { color: C.line, lineWidth: 2, priceLineVisible: false, lastValueVisible: true, title: p.ticker });
    price.current.setData(p.bars.map((b) => ({ time: b.date as Time, value: b.close })));
    ch.timeScale().fitContent();
    return () => { ch.remove(); chart.current = null; lines.current = {}; cone.current = []; };
  }, [p]);

  // horizontal overlays
  useEffect(() => {
    const s = price.current;
    if (!s) return;
    const mk = (v: number, color: string, title: string, style = LineStyle.Dashed) => s.createPriceLine({ price: v, color, title, lineWidth: 1, lineStyle: style, axisLabelVisible: true });
    for (const k of ["dcf", "street", "range"] as const) {
      for (const l of lines.current[k] ?? []) s.removePriceLine(l);
      lines.current[k] = [];
      if (!on[k]) continue;
      if (k === "dcf") lines.current.dcf = [mk(p.fair.bear, C.bear, "Bear"), mk(p.fair.base, C.base, "Base", LineStyle.Solid), mk(p.fair.bull, C.bull, "Bull")];
      if (k === "street") lines.current.street = [mk(p.street.low, C.amber, "Street low", LineStyle.Dotted), mk(p.street.median, C.amber, "Street median"), mk(p.street.high, C.amber, "Street high", LineStyle.Dotted)];
      if (k === "range") lines.current.range = [mk(p.hi52, "#8494B8", "52w high", LineStyle.SparseDotted), mk(p.lo52, "#8494B8", "52w low", LineStyle.SparseDotted)];
    }
  }, [on, p]);

  // Monte Carlo cone: layered areas, then the median as a dashed line
  useEffect(() => {
    const ch = chart.current;
    if (!ch) return;
    for (const s of cone.current) ch.removeSeries(s);
    cone.current = [];
    if (on.cone) {
      const last = p.bars.at(-1)!;
      const pts = (arr: number[]) => [{ time: last.date as Time, value: last.close }, ...p.cone.months.map((m, i) => ({ time: addMonths(last.date, m) as Time, value: arr[i] }))];
      const area = (arr: number[], fill: string) => {
        const a = ch.addSeries(AreaSeries, { topColor: fill, bottomColor: fill, lineColor: "#22D3EE55", lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
        a.setData(pts(arr)); return a;
      };
      cone.current.push(area(p.cone.p95, C.coneLight), area(p.cone.p75, C.coneMid), area(p.cone.p25, C.coneLight), area(p.cone.p5, C.bg));
      const med = ch.addSeries(LineSeries, { color: C.cyan, lineWidth: 2, lineStyle: LineStyle.Dashed, priceLineVisible: false, lastValueVisible: true, title: "MC median" });
      med.setData(pts(p.cone.p50));
      cone.current.push(med);
      // keep the price line drawn above the cone
      price.current?.applyOptions({});
    }
  }, [on.cone, p]);

  useEffect(() => {
    const ch = chart.current;
    if (!ch) return;
    const last = p.bars.at(-1)!.date;
    if (range === "ALL") { ch.timeScale().fitContent(); return; }
    const from = addMonths(last, range === "6M" ? -6 : -12), to = on.cone ? addMonths(last, 24) : last;
    ch.timeScale().setVisibleRange({ from: from as Time, to: to as Time });
  }, [range, on.cone, p]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5" role="group" aria-label="Chart overlays">
        {OVERLAYS.map((o) => (
          <label key={o.key} className="mono flex cursor-pointer items-center gap-1.5 text-[12px]">
            <input type="checkbox" checked={on[o.key]} onChange={() => setOn((s) => ({ ...s, [o.key]: !s[o.key] }))} className="accent-cyan-400" />
            {o.label}
          </label>
        ))}
        <div className="ml-auto flex gap-1">
          {(["6M", "1Y", "ALL"] as const).map((r) => <button key={r} className="btn !px-2 !py-1" aria-pressed={range === r} style={range === r ? { borderColor: C.cyan, color: C.cyan } : undefined} onClick={() => setRange(r)}>{r}</button>)}
        </div>
      </div>
      <div ref={el} className="h-[420px] w-full" role="img" aria-label={`${p.ticker} daily closes with overlays; the numbers are listed in the forecast table`} />
      <p className="px-4 py-2 text-[11.5px] dim">Cone: 10,000 simulated paths, lightest band 5th–95th percentile, darker band 25th–75th, dashed line the median. It shows the spread the model's volatility implies, not a forecast.</p>
    </div>
  );
}
