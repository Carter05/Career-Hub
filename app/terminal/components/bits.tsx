// Small server-safe building blocks for the Terminal: sparkline, fair-value gauge, change figure, source tag.
import { pct, money } from "@/lib/format";

/** Company colours for the globe and constellation (validated on #060A13). */
export const CO: Record<string, string> = { NVDA: "#3E9BF0", UBER: "#CF5C9C", SPCX: "#B8901A" };
export const SC = { bear: "#F0604E", base: "#4F9DFF", bull: "#1DB98B" }; // validated on #0B1220 (dataviz validator, dark mode)

export function Sparkline({ values, w = 120, h = 30, label }: { values: number[]; w?: number; h?: number; label: string }) {
  if (values.length < 2) return <span className="dim">–</span>;
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * (w - 2) + 1).toFixed(1)},${(h - 2 - ((v - lo) / span) * (h - 4)).toFixed(1)}`);
  const up = values.at(-1)! >= values[0];
  const col = up ? SC.bull : SC.bear;
  const id = `sg-${label.replace(/\W/g, "")}`;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${label}: ${up ? "up" : "down"} ${pct(values.at(-1)! / values[0] - 1, 1, true)} over the period`}>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={col} stopOpacity=".35" /><stop offset="1" stopColor={col} stopOpacity="0" /></linearGradient></defs>
      <polygon points={`1,${h} ${pts.join(" ")} ${w - 1},${h}`} fill={`url(#${id})`} />
      <polyline points={pts.join(" ")} fill="none" stroke={col} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

/** Where the price sits against the bear / base / bull DCF values. */
export function Gauge({ price, bear, base, bull, cur = "US$", w = 180 }: { price: number; bear: number; base: number; bull: number; cur?: string; w?: number }) {
  const lo = Math.min(bear, price) * 0.92, hi = Math.max(bull, price) * 1.05, x = (v: number) => 4 + ((v - lo) / (hi - lo)) * (w - 8);
  const h = 26;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img"
      aria-label={`Price ${money(price, cur)} against DCF bear ${money(bear, cur)}, base ${money(base, cur)}, bull ${money(bull, cur)}`}>
      <title>{`Price ${money(price, cur)} · bear ${money(bear, cur)} · base ${money(base, cur)} · bull ${money(bull, cur)}`}</title>
      <rect x={x(bear)} y={10} width={Math.max(x(base) - x(bear) - 1, 0)} height={6} rx={3} fill={SC.bear} opacity=".55" />
      <rect x={x(base) + 1} y={10} width={Math.max(x(bull) - x(base) - 1, 0)} height={6} rx={3} fill={SC.bull} opacity=".55" />
      <line x1={x(base)} x2={x(base)} y1={6} y2={20} stroke={SC.base} strokeWidth="2" />
      <path d={`M${x(price) - 5},2 L${x(price) + 5},2 L${x(price)},9 Z`} fill="#DCE6FF" />
      <line x1={x(price)} x2={x(price)} y1={9} y2={22} stroke="#DCE6FF" strokeWidth="1.5" />
    </svg>
  );
}

export function Chg({ v, d = 1 }: { v: number | null | undefined; d?: number }) {
  if (v == null) return <span className="dim">–</span>;
  return <span className={v > 0 ? "up" : v < 0 ? "down" : "muted"}>{v > 0 ? "▲" : v < 0 ? "▼" : "•"} {pct(v, d, true)}</span>;
}
export const Tag = ({ kind }: { kind: "model" | "computed" }) => <span className={`tag ${kind}`} title={kind === "model" ? "From the Excel model" : "Calculated here from model inputs; not in the model"}>{kind}</span>;

export function Panel({ title, right, children, className = "" }: { title: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`panel fade-in ${className}`}>
      <div className="panel-h"><b>{title}</b>{right && <span className="normal-case tracking-normal">{right}</span>}</div>
      {children}
    </section>
  );
}
