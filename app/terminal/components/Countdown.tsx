"use client";
// Live countdown to a date (the models give dates, not times, so it counts to the start of that day, Toronto time).
import { useEffect, useState } from "react";

const target = (date: string) => {
  // midnight America/Toronto ≈ 05:00 UTC (04:00 in summer); the hour is approximate because the event time is not in the model
  const d = new Date(`${date}T05:00:00Z`);
  return d.getTime();
};
export function Countdown({ date, compact = false }: { date: string; compact?: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (now == null) return <span className="mono dim">…</span>;
  const ms = target(date) - now;
  if (ms <= 0) return <span className="mono muted">{ms > -864e5 ? "today" : "passed"}</span>;
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4), s = Math.floor((ms % 6e4) / 1e3);
  const pad = (n: number) => String(n).padStart(2, "0");
  return <span className="mono" suppressHydrationWarning>{compact ? `${d}d ${pad(h)}h` : <><b style={{ color: "var(--t-cyan)" }}>{d}</b><span className="dim">d</span> {pad(h)}<span className="dim">h</span> {pad(m)}<span className="dim">m</span> {pad(s)}<span className="dim">s</span></>}</span>;
}
