// Macro strip: S&P 500, TSX, CAD/USD, US and Canada 10-year yields, Bank of Canada rate. From data/terminal/macro.json (nightly snapshot).
import type { MacroSeries } from "@/lib/terminal";
import { num, longDate } from "@/lib/format";

const fmt = (s: MacroSeries) => (s.value == null ? "–" : s.unit === "pct" ? `${s.value.toFixed(2)}%` : s.unit === "fx" ? s.value.toFixed(4) : num(s.value, 0));
const chg = (s: MacroSeries) => {
  if (s.change == null || s.value == null) return null;
  if (s.unit === "pct") return `${s.change >= 0 ? "+" : "−"}${Math.abs(s.change * 100).toFixed(0)}bp`;
  const p = s.change / (s.value - s.change);
  return `${p >= 0 ? "+" : "−"}${Math.abs(p * 100).toFixed(2)}%`;
};

export function MacroStrip({ series, updated }: { series: MacroSeries[]; updated?: string }) {
  if (!series.length) return null;
  return (
    <div className="border-t" style={{ borderColor: "var(--t-line)" }}>
      <ul className="mx-auto flex max-w-[1500px] gap-x-6 gap-y-1 overflow-x-auto px-3 py-1.5 sm:px-5" aria-label={`Macro snapshot${updated ? `, saved ${longDate(updated)}` : ""}`}>
        {series.map((s) => {
          const c = chg(s);
          return (
            <li key={s.key} className="mono flex shrink-0 items-baseline gap-2 text-[12px]">
              <a href={s.source.url} target="_blank" rel="noopener" className="dim hover:underline" title={`${s.source.publisher}${s.date ? `, ${longDate(s.date)}` : ""}${s.stale ? " (last saved value)" : ""}`}>{s.label}</a>
              <span>{s.value == null ? <span className="dim" title={s.note}>n/a</span> : fmt(s)}</span>
              {c && <span className={s.change! > 0 ? "up" : s.change! < 0 ? "down" : "muted"}>{c}</span>}
              {s.date && <span className="dim text-[10.5px]">{s.date.slice(5)}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
