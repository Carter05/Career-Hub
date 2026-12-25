// Shared Research building blocks: sections, data tables, source notes.
import Link from "next/link";
import type { Row } from "@/lib/extract";
import { byUnit, longDate, shortPeriod, type Cellish } from "@/lib/format";

export function Section({ id, kicker, title, children, lead }: { id: string; kicker?: string; title: string; lead?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-rule pt-10 mt-14" aria-labelledby={`${id}-h`}>
      {kicker && <p className="kicker">{kicker}</p>}
      <h2 id={`${id}-h`} className="mt-1">{title}</h2>
      {lead && <div className="mt-3 max-w-3xl text-[15.5px] text-ink/85">{lead}</div>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** Where a block of numbers came from: the workbook sheet and its as-of date (and the download). */
export function ModelSource({ file, sheet, asOf, extra }: { file: string; sheet: string; asOf: string | null; extra?: string }) {
  const name = file.split("/").pop()!;
  return (
    <p className="note mt-2">
      Source: <a href={`/downloads/models/${name}`}>{name}</a>, sheet <span className="whitespace-nowrap">{sheet}</span>, as of {longDate(asOf)}.{extra ? ` ${extra}` : ""}
    </p>
  );
}

export function Computed({ children }: { children: React.ReactNode }) {
  return <p className="note mt-2"><span className="rounded-sm border border-claret/40 px-1.5 py-px text-[11px] uppercase tracking-wider text-claret">Computed, not in the model</span> {children}</p>;
}

type Col = { key: string; label?: string; fmt?: (v: Cellish, r: Row) => string };

/** A table straight from exported rows. Unit-aware formatting; section rows become sub-headings. */
export function DataTable({ rows, cols, caption, unitKey = "Unit", fmt, emphasis = [], totals = [], cur = "US$", labelHeader = "" }: {
  rows: Row[]; cols: (string | Col)[]; caption?: string; unitKey?: string; fmt?: (v: Cellish, r: Row, col: string) => string;
  emphasis?: string[]; totals?: string[]; cur?: string; labelHeader?: string;
}) {
  const cs: Col[] = cols.map((c) => (typeof c === "string" ? { key: c } : c));
  return (
    <div className="overflow-x-auto">
      <table className="data">
        {caption && <caption>{caption}</caption>}
        <thead>
          <tr><th scope="col">{labelHeader}</th>{cs.map((c) => <th key={c.key} scope="col">{c.label ?? shortPeriod(c.key)}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => r.section
            ? <tr key={i} className="section"><td colSpan={cs.length + 1}>{r.label}</td></tr>
            : (
              <tr key={i} className={`${emphasis.includes(r.label) ? "em" : ""} ${totals.includes(r.label) ? "total" : ""}`}>
                <td>{r.label}</td>
                {cs.map((c) => {
                  const v = r[c.key] as Cellish;
                  return <td key={c.key}>{c.fmt ? c.fmt(v, r) : fmt ? fmt(v, r, c.key) : byUnit(v, r[unitKey] as string, cur)}</td>;
                })}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

export function Tile({ label, value, note, accent }: { label: string; value: React.ReactNode; note?: React.ReactNode; accent?: boolean }) {
  return (
    <div className={`border-t-2 ${accent ? "border-claret" : "border-ink"} pt-3`}>
      <div className="text-[12.5px] text-muted">{label}</div>
      <div className="serif mt-1 text-[1.9rem] leading-none tabular-nums">{value}</div>
      {note && <div className="note mt-1.5">{note}</div>}
    </div>
  );
}

export function Bullets({ items }: { items: React.ReactNode[] }) {
  return <ul className="space-y-2.5">{items.map((t, i) => <li key={i} className="flex gap-3"><span aria-hidden className="mt-[0.7em] h-[5px] w-[5px] shrink-0 rounded-full bg-claret" /><span>{t}</span></li>)}</ul>;
}

export function Crumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="note no-print">
      {items.map((it, i) => <span key={i}>{i > 0 && <span className="mx-2 text-rule">/</span>}{it.href ? <Link href={it.href}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}</span>)}
    </nav>
  );
}
