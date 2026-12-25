"use client";
// Top bar, tabs, live clock, command palette (Ctrl/Cmd+K) and keyboard shortcuts for the whole Terminal.
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

type Co = { ticker: string; name: string; kind: string };
export const TABS = [
  { href: "/terminal/", label: "Overview", key: "1" },
  { href: "/terminal/globe/", label: "Globe", key: "2" },
  { href: "/terminal/constellation/", label: "Constellation", key: "3" },
  { href: "/terminal/calendar/", label: "Calendar", key: "4" },
  { href: "/terminal/pipeline/", label: "Pipeline", key: "5" },
  { href: "/terminal/scorecard/", label: "Scorecard", key: "6" },
  { href: "/terminal/positions/", label: "Positions", key: "7" },
  { href: "/terminal/options/", label: "Options", key: "8" },
];
type Cmd = { id: string; label: string; hint: string; run: () => void };

export function Chrome({ companies, brand, children }: { companies: Co[]; brand: string; children?: React.ReactNode }) {
  const path = usePathname(), router = useRouter();
  const [open, setOpen] = useState(false), [help, setHelp] = useState(false);
  const [q, setQ] = useState(""), [sel, setSel] = useState(0);
  const [now, setNow] = useState<Date | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);

  const cmds: Cmd[] = useMemo(() => [
    ...TABS.map((t) => ({ id: t.href, label: `Go to ${t.label}`, hint: t.key, run: () => router.push(t.href) })),
    ...companies.map((c) => ({ id: `t-${c.ticker}`, label: `${c.ticker}  ${c.name}`, hint: "Terminal", run: () => router.push(`/terminal/${c.ticker.toLowerCase()}/`) })),
    ...companies.map((c) => ({ id: `r-${c.ticker}`, label: `${c.ticker} research report`, hint: "Research", run: () => { window.location.href = `/research/${c.ticker.toLowerCase()}/`; } })),
    { id: "home", label: "Open the Research site", hint: "Research", run: () => { window.location.href = "/"; } },
    { id: "help", label: "Keyboard shortcuts", hint: "?", run: () => setHelp(true) },
  ], [companies, router]);
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return cmds.filter((c) => words.every((w) => c.label.toLowerCase().includes(w) || c.hint.toLowerCase().includes(w))).slice(0, 12);
  }, [q, cmds]);

  useEffect(() => {
    let g = false, gTimer: ReturnType<typeof setTimeout> | undefined;
    const onKey = (e: KeyboardEvent) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName ?? "");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); setQ(""); setSel(0); return; }
      if (e.key === "Escape") { setOpen(false); setHelp(false); return; }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") { e.preventDefault(); setOpen(true); setQ(""); setSel(0); return; }
      if (e.key === "?") { setHelp((h) => !h); return; }
      const tab = TABS.find((t) => t.key === e.key);
      if (tab) { router.push(tab.href); return; }
      if (e.key === "g") { g = true; clearTimeout(gTimer); gTimer = setTimeout(() => (g = false), 900); return; }
      if (g) { g = false; if (e.key === "r") window.location.href = "/"; }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
  useEffect(() => { if (open) setTimeout(() => input.current?.focus(), 0); }, [open]);

  const active = (href: string) => (href === "/terminal/" ? path === "/terminal/" || path === "/terminal" : path.startsWith(href));
  const et = now?.toLocaleTimeString("en-CA", { timeZone: "America/Toronto", hour12: false });

  return (
    <header className="sticky top-0 z-30 border-b backdrop-blur" style={{ borderColor: "var(--t-line)", background: "#060A13d9" }}>
      <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-5 xl:flex-nowrap">
        <Link href="/terminal/" className="mono flex items-center gap-2 text-[13px] font-semibold tracking-[.2em]">
          <span className="live-dot" aria-hidden /> <span style={{ color: "var(--t-cyan)" }}>{brand.toUpperCase()}</span><span className="dim">//</span>TERMINAL
        </Link>
        <nav aria-label="Terminal" className="tabs flex min-w-0 gap-0.5 overflow-x-auto whitespace-nowrap">
          {TABS.map((t) => <Link key={t.href} href={t.href} aria-current={active(t.href) ? "page" : undefined}><span className="dim mr-1 hidden 2xl:inline">{t.key}</span>{t.label}</Link>)}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-3">
          <span className="mono hidden text-[12px] muted sm:inline" suppressHydrationWarning>{et ? `${et} ET` : ""}</span>
          <button className="btn" onClick={() => { setOpen(true); setQ(""); setSel(0); }} aria-label="Open command palette"><span className="muted">Search</span> <kbd>Ctrl K</kbd></button>
          <a href="/" className="btn hidden lg:inline-block">Research</a>
        </div>
      </div>
      {children}

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-3 pt-[12vh]" onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-label="Command palette">
          <div className="panel glow fade-in w-full max-w-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <input ref={input} autoFocus value={q} placeholder="Type a ticker, a page or a command…" aria-label="Command"
              className="w-full !rounded-none !border-0 !border-b !px-4 !py-3 !text-[15px]" style={{ borderColor: "var(--t-line)" }}
              onChange={(e) => { setQ(e.target.value); setSel(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, shown.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
                if (e.key === "Enter" && shown[sel]) { shown[sel].run(); setOpen(false); }
              }} />
            <ul role="listbox" className="max-h-[50vh] overflow-auto py-1">
              {shown.map((c, i) => (
                <li key={c.id} role="option" aria-selected={i === sel} onMouseEnter={() => setSel(i)} onClick={() => { c.run(); setOpen(false); }}
                  className="mono flex cursor-pointer justify-between px-4 py-2 text-[13px]" style={i === sel ? { background: "#22D3EE14", color: "var(--t-cyan)" } : undefined}>
                  <span>{c.label}</span><span className="dim">{c.hint}</span>
                </li>
              ))}
              {!shown.length && <li className="px-4 py-3 muted">No match.</li>}
            </ul>
          </div>
        </div>
      )}
      {help && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-3 pt-[12vh]" onClick={() => setHelp(false)} role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
          <div className="panel glow fade-in w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
            <p className="panel-h !border-0 !p-0">Keyboard shortcuts</p>
            <dl className="mono mt-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[13px]">
              <dt><kbd>Ctrl</kbd> <kbd>K</kbd> / <kbd>/</kbd></dt><dd>Command palette</dd>
              <dt><kbd>1</kbd>–<kbd>8</kbd></dt><dd>Switch tab</dd>
              <dt><kbd>j</kbd> <kbd>k</kbd></dt><dd>Move in the watchlist</dd>
              <dt><kbd>Enter</kbd></dt><dd>Open the selected company</dd>
              <dt><kbd>g</kbd> then <kbd>r</kbd></dt><dd>Go to Research</dd>
              <dt><kbd>?</kbd></dt><dd>This help</dd>
              <dt><kbd>Esc</kbd></dt><dd>Close</dd>
            </dl>
          </div>
        </div>
      )}
    </header>
  );
}
