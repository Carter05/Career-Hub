// GET /api/prices?tickers=NVDA,UBER&days=365 → daily closes for covered public companies only.
// Cached for a day at the CDN, and the provider call itself is cached for a day (lib/prices.ts).
import { NextResponse } from "next/server";
import { loadCoverage } from "@/lib/coverage";
import { getPrices } from "@/lib/prices";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const allowed = new Set(loadCoverage().companies.filter((c) => c.kind === "public").map((c) => c.ticker));
  const asked = (q.get("tickers") || "").toUpperCase().split(",").map((t) => t.trim()).filter(Boolean);
  const tickers = asked.filter((t) => allowed.has(t));
  if (!tickers.length) return NextResponse.json({ error: "Ask for covered public tickers, e.g. ?tickers=NVDA", covered: [...allowed] }, { status: 400 });
  const days = Math.min(Math.max(Number(q.get("days")) || 365, 5), 2000);
  const series = (await Promise.all(tickers.map((t) => getPrices(t, days)))).filter(Boolean);
  return NextResponse.json(
    { series, skipped: asked.filter((t) => !allowed.has(t)) },
    { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=3600" } },
  );
}
