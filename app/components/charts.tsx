// Research charts: server-rendered SVG (no JavaScript, prints crisply). Hover shows exact values via <title>.
// Palette validated with the dataviz checker on the ivory surface (CVD-safe, all pairs):
//   bear #C4502A · base #2D5FB8 · bull #0F9A7A. Ink/axes use the site's navy; price uses ink.
import { longDate } from "@/lib/format";

export const SCEN = { Bear: "#C4502A", Base: "#2D5FB8", Bull: "#0F9A7A" } as const;
export type Scen = keyof typeof SCEN;
const INK = "#14284B", MUTED = "#6B7488", GRID = "#E4DDCD";
type Fmt = (v: number) => string;

/** "nice" axis ticks */
function ticks(min: number, max: number, n = 4) {
  if (min === max) { min -= 1; max += 1; }
  const step0 = (max - min) / n;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0)!;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toFixed(10));
  return out;
}
const lin = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);

export function Legend({ items }: { items: { label: string; color: string; dash?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink/80" aria-label="Legend">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2">
          <svg width="18" height="8" aria-hidden><line x1="1" y1="4" x2="17" y2="4" stroke={i.color} strokeWidth="2.5" strokeDasharray={i.dash ? "4 3" : undefined} strokeLinecap="round" /></svg>
          {i.label}
        </li>
      ))}
    </ul>
  );
}

// ---------------- Football field ----------------
export function FootballField({ rows, markers, fmt, title, width = 1100 }: {
  rows: { label: string; low: number; high: number; basis?: string; emphasis?: boolean }[];
  markers: { label: string; value: number; color: string; dash?: boolean }[];
  fmt: Fmt; title: string; width?: number;
}) {
  const W = width, rowH = width <= 900 ? 25 : 32, top = 30, left = width < 700 ? 150 : 210, right = 30, H = top + rows.length * rowH + 30;
  const all = rows.flatMap((r) => [r.low, r.high]).concat(markers.map((m) => m.value));
  const tk = ticks(Math.min(...all), Math.max(...all), 5);
  const x = lin(tk[0], tk[tk.length - 1], left, W - right);
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="w-full h-auto">
        {tk.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={top - 6} y2={H - 26} stroke={GRID} />
            <text x={x(t)} y={H - 10} textAnchor="middle" fontSize="11" fill={MUTED}>{fmt(t)}</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const y = top + i * rowH;
          return (
            <g key={r.label}>
              <text x={left - 12} y={y + rowH / 2 + 4} textAnchor="end" fontSize="12.5" fill={INK} fontWeight={r.emphasis ? 600 : 400}>{r.label}</text>
              <rect x={x(r.low)} y={y + 7} width={Math.max(2, x(r.high) - x(r.low))} height={rowH - 14} rx="4" fill={r.emphasis ? INK : "#8EA0C4"}>
                <title>{`${r.label}: ${fmt(r.low)} – ${fmt(r.high)}${r.basis ? ` (${r.basis})` : ""}`}</title>
              </rect>
            </g>
          );
        })}
        {markers.map((m, i) => (
          <g key={m.label}>
            <line x1={x(m.value)} x2={x(m.value)} y1={top - 6} y2={H - 26} stroke={m.color} strokeWidth="2" strokeDasharray={m.dash ? "5 4" : undefined}>
              <title>{`${m.label}: ${fmt(m.value)}`}</title>
            </line>
            <text x={x(m.value)} y={top - 12 - (i % 2) * 0} textAnchor={i % 2 ? "start" : "end"} dx={i % 2 ? 4 : -4} fontSize="11.5" fill={INK}>{`${m.label} ${fmt(m.value)}`}</text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

// ---------------- Line charts ----------------
type Series = { label: string; color: string; values: (number | null)[]; dash?: boolean; width?: number };

export function LineChart({ xLabels, series, fmt, title, height = 220, band, hline, xTickEvery = 1, zero = false, width = 1100 }: {
  xLabels: string[]; series: Series[]; fmt: Fmt; title: string; height?: number;
  band?: { low: (number | null)[]; high: (number | null)[]; label: string };
  hline?: { value: number; label: string; color: string }[];
  xTickEvery?: number; zero?: boolean; width?: number;
}) {
  const W = width, H = height, top = 14, bottom = 26, left = width < 500 ? 58 : 64, right = 14;
  const vals = series.flatMap((s) => s.values).concat(band ? [...band.low, ...band.high] : []).concat(hline?.map((h) => h.value) ?? []).filter((v): v is number => v != null);
  if (zero) vals.push(0);
  const tk = ticks(Math.min(...vals), Math.max(...vals), 4);
  const y = lin(tk[0], tk[tk.length - 1], H - bottom, top);
  const x = (i: number) => left + (xLabels.length === 1 ? 0 : (i / (xLabels.length - 1)) * (W - left - right));
  const path = (vs: (number | null)[]) => vs.reduce((d, v, i) => (v == null ? d : `${d}${d && vs[i - 1] != null ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`), "");
  const step = (W - left - right) / Math.max(1, xLabels.length - 1);
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="w-full h-auto">
        {tk.map((t) => (
          <g key={t}>
            <line x1={left} x2={W - right} y1={y(t)} y2={y(t)} stroke={t === 0 ? MUTED : GRID} />
            <text x={left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={MUTED}>{fmt(t)}</text>
          </g>
        ))}
        {xLabels.map((l, i) => (i % xTickEvery === 0 || i === xLabels.length - 1) && (
          <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === xLabels.length - 1 ? "end" : "middle"} fontSize="11" fill={MUTED}>{l}</text>
        ))}
        {band && (
          <path d={`${path(band.high)}${band.low.map((v, i) => [i, v] as const).reverse().filter(([, v]) => v != null).map(([i, v]) => `L${x(i)},${y(v!)}`).join("")}Z`} fill="#2D5FB8" opacity="0.12">
            <title>{band.label}</title>
          </path>
        )}
        {hline?.map((h) => (
          <g key={h.label}>
            <line x1={left} x2={W - right} y1={y(h.value)} y2={y(h.value)} stroke={h.color} strokeWidth="1.5" strokeDasharray="5 4" />
            <text x={W - right} y={y(h.value) - 5} textAnchor="end" fontSize="11" fill={INK}>{`${h.label} ${fmt(h.value)}`}</text>
          </g>
        ))}
        {series.map((s) => (
          <path key={s.label} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={s.width ?? 2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dash ? "5 4" : undefined} />
        ))}
        {/* hover columns: one invisible target per x, listing every series */}
        {xLabels.map((l, i) => (
          <rect key={i} x={x(i) - step / 2} y={top} width={step} height={H - top - bottom} fill="transparent">
            <title>{[l, ...series.filter((s) => s.values[i] != null).map((s) => `${s.label}: ${fmt(s.values[i]!)}`), ...(band && band.low[i] != null ? [`${band.label}: ${fmt(band.low[i]!)} – ${fmt(band.high[i]!)}`] : [])].join("\n")}</title>
          </rect>
        ))}
      </svg>
    </figure>
  );
}

/** Daily closes saved in the model, with valuation levels and dated events. */
export function PriceHistory({ bars, levels, events, fmt, title }: {
  bars: [string, number][]; levels: { label: string; value: number; color: string }[];
  events: { label: string; date: string | null; price: unknown }[]; fmt: Fmt; title: string;
}) {
  const W = 1100, H = 360, top = 16, bottom = 26, left = 64, right = 130;
  const closes = bars.map((b) => b[1]);
  const tk = ticks(Math.min(...closes, ...levels.map((l) => l.value)), Math.max(...closes, ...levels.map((l) => l.value)), 5);
  const y = lin(tk[0], tk[tk.length - 1], H - bottom, top);
  const x = (i: number) => left + (i / (bars.length - 1)) * (W - left - right);
  const d = bars.map((b, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(b[1]).toFixed(1)}`).join("");
  const months = bars.map((b, i) => [b[0], i] as const).filter(([dt], i) => i === 0 || dt.slice(0, 7) !== bars[i - 1][0].slice(0, 7));
  const idx = (date: string) => bars.findIndex((b) => b[0] >= date);
  // spread level labels so they never overlap
  const lab = levels.map((l) => ({ ...l, ly: y(l.value) })).sort((a, b) => a.ly - b.ly);
  for (let i = 1; i < lab.length; i++) lab[i].ly = Math.max(lab[i].ly, lab[i - 1].ly + 14);
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="w-full h-auto">
        {tk.map((t) => (
          <g key={t}>
            <line x1={left} x2={W - right} y1={y(t)} y2={y(t)} stroke={GRID} />
            <text x={left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={MUTED}>{fmt(t)}</text>
          </g>
        ))}
        {months.filter((_, i) => i % 2 === 0).map(([dt, i]) => (
          <text key={dt} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill={MUTED}>{longDate(dt).split(" ").slice(1).join(" ").replace(/ 20(\d\d)/, " ’$1")}</text>
        ))}
        {lab.map((l) => (
          <g key={l.label}>
            <line x1={left} x2={W - right} y1={y(l.value)} y2={y(l.value)} stroke={l.color} strokeWidth="1.5" strokeDasharray="5 4" />
            <text x={W - right + 6} y={l.ly + 4} fontSize="11" fill={INK}>{`${l.label} ${fmt(l.value)}`}</text>
          </g>
        ))}
        <path d={d} fill="none" stroke={INK} strokeWidth="1.75" strokeLinejoin="round" />
        {events.filter((e) => e.date && idx(e.date) >= 0).map((e) => {
          const i = idx(e.date!);
          return (
            <g key={e.label + e.date}>
              <circle cx={x(i)} cy={y(bars[i][1])} r="4.5" fill="#FAF7F0" stroke={INK} strokeWidth="2"><title>{`${longDate(e.date)}: ${e.label} (${fmt(bars[i][1])})`}</title></circle>
            </g>
          );
        })}
        {bars.map((b, i) => i % 5 === 0 && (
          <rect key={b[0]} x={x(i) - 3} y={top} width={(W - left - right) / bars.length * 5} height={H - top - bottom} fill="transparent"><title>{`${longDate(b[0])}: ${fmt(b[1])}`}</title></rect>
        ))}
      </svg>
    </figure>
  );
}

// ---------------- Horizontal bars (method comparisons) ----------------
export function Bars({ rows, fmt, title, refLine }: { rows: { label: string; value: number; note?: string }[]; fmt: Fmt; title: string; refLine?: { label: string; value: number } }) {
  const W = 1100, rowH = 32, left = 200, right = 220, top = refLine ? 22 : 6, H = top + rows.length * rowH + 22;
  const tk = ticks(0, Math.max(...rows.map((r) => r.value), refLine?.value ?? 0), 4);
  const x = lin(0, tk[tk.length - 1], left, W - right);
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="w-full h-auto">
        {tk.map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={top - 4} y2={H - 20} stroke={GRID} /><text x={x(t)} y={H - 6} textAnchor="middle" fontSize="11" fill={MUTED}>{fmt(t)}</text></g>)}
        {rows.map((r, i) => (
          <g key={r.label}>
            <text x={left - 10} y={top + i * rowH + rowH / 2 + 4} textAnchor="end" fontSize="12.5" fill={INK}>{r.label}</text>
            <rect x={left} y={top + i * rowH + 7} width={Math.max(2, x(r.value) - left)} height={rowH - 14} rx="4" fill="#8EA0C4"><title>{`${r.label}: ${fmt(r.value)}${r.note ? ` · ${r.note}` : ""}`}</title></rect>
            <text x={x(r.value) + 6} y={top + i * rowH + rowH / 2 + 4} fontSize="11.5" fill={INK}>{r.note ?? fmt(r.value)}</text>
          </g>
        ))}
        {refLine && <g><line x1={x(refLine.value)} x2={x(refLine.value)} y1={top - 6} y2={H - 20} stroke={INK} strokeWidth="2" /><text x={x(refLine.value)} y={top - 10} textAnchor="middle" fontSize="11.5" fill={INK}>{`${refLine.label} ${fmt(refLine.value)}`}</text></g>}
      </svg>
    </figure>
  );
}

// ---------------- Sensitivity heatmap (HTML table: readable text, prints well) ----------------
/** Diverging colour around a reference value (the market price, or the concluded value): rust below, teal above, neutral near it. */
function divergingFill(v: number, ref: number, span: number) {
  const t = Math.max(-1, Math.min(1, (v - ref) / (span || 1)));
  const a = Math.abs(t) * 0.42;
  if (Math.abs(t) < 0.04) return "#EFEBE2";
  return t < 0 ? `rgba(196,80,42,${a.toFixed(3)})` : `rgba(15,154,122,${a.toFixed(3)})`;
}
export function Heatmap({ grid, fmtCell, fmtRow, fmtCol, refValue, refLabel, base }: {
  grid: { title: string; rowLabel: string; colLabel: string; cols: number[]; rows: number[]; values: number[][] };
  fmtCell: Fmt; fmtRow: Fmt; fmtCol: Fmt; refValue: number; refLabel: string; base: { r: number; c: number };
}) {
  const span = Math.max(...grid.values.flat().map((v) => Math.abs(v - refValue)));
  return (
    <figure className="chart">
      <figcaption className="mb-2 text-[13px] text-ink/75">{grid.title}. Colour: below {refLabel} (rust) or above it (teal); outlined cell = model case.</figcaption>
      <div className="overflow-x-auto">
        <table className="heat w-full text-[13px] tabular-nums">
          <thead>
            <tr><th scope="col" className="text-left font-normal text-ink/70">{grid.rowLabel} ↓ / {grid.colLabel} →</th>{grid.cols.map((c, j) => <th key={j} scope="col">{fmtCol(c)}</th>)}</tr>
          </thead>
          <tbody>
            {grid.rows.map((r, i) => (
              <tr key={i}>
                <th scope="row">{fmtRow(r)}</th>
                {grid.values[i].map((v, j) => (
                  <td key={j} style={{ background: divergingFill(v, refValue, span) }} className={i === base.r && j === base.c ? "outline-2 outline-ink -outline-offset-2 font-semibold" : ""} title={`${grid.rowLabel} ${fmtRow(r)}, ${grid.colLabel} ${fmtCol(c(grid.cols[j]))}: ${fmtCell(v)}`}>{fmtCell(v)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
const c = (v: number) => v;
