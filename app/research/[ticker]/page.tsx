import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadCoverage, loadCompany } from "@/lib/coverage";
import { isPublic, isPrivate, headline } from "@/lib/research";
import { money, pct } from "@/lib/format";
import { PublicReport } from "./PublicReport";
import { PrivateReport } from "./PrivateReport";

export const dynamicParams = false;
export function generateStaticParams() {
  return loadCoverage().companies.filter((c) => c.status === "published").map((c) => ({ ticker: c.ticker.toLowerCase() }));
}

function find(ticker: string) {
  const entry = loadCoverage().companies.find((c) => c.ticker.toLowerCase() === ticker.toLowerCase() && c.status === "published");
  const c = entry && loadCompany(entry.ticker);
  return entry && c?.model ? { entry, c } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ ticker: string }> }): Promise<Metadata> {
  const f = find((await params).ticker);
  if (!f) return {};
  const { c } = f;
  const description = isPublic(c)
    ? (() => { const h = headline(c); return `${c.name} (${c.ticker}): base-case DCF ${money(h.fairValue)} vs ${money(h.price)} (${pct(h.upside, 0, true)}), ${h.rating}. Model as of ${c.as_of}.`; })()
    : `${c.name}: private-company valuation. ${c.model!.cover.headline}. As of ${c.as_of}.`;
  return { title: `${c.name}${isPublic(c) ? ` (${c.ticker})` : ""}`, description, openGraph: { title: c.name, description } };
}

export default async function Page({ params }: { params: Promise<{ ticker: string }> }) {
  const f = find((await params).ticker);
  if (!f) notFound();
  if (isPublic(f.c)) return <PublicReport c={f.c} entry={f.entry} />;
  if (isPrivate(f.c)) return <PrivateReport c={f.c} entry={f.entry} />;
  notFound();
}
