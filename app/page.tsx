// Phase 1 placeholder: proves the data foundation end to end (Excel → JSON → page). Phase 2 replaces it.
import { loadCoverage, loadCompany } from "@/lib/coverage";
import { BRAND } from "@/lib/brand";

const fmt = (v: unknown, d = 2) => (typeof v === "number" ? v.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d }) : String(v ?? "–"));

export default function Home() {
  const rows = loadCoverage().companies.map((c) => ({ c, f: loadCompany(c.ticker) }));
  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <p className="text-sm uppercase tracking-widest text-claret">Preview · data foundation</p>
      <h1 className="mt-2 font-serif text-4xl">{BRAND.name}</h1>
      <p className="mt-3 max-w-2xl">The Research site is being built. Below, each covered company's headline value, read from its Excel model.</p>
      <table className="mt-10 w-full border-collapse text-left">
        <thead><tr className="border-b border-ink"><th className="py-2">Company</th><th>Lead value</th><th>Reference</th><th>As of</th><th>Model checks</th></tr></thead>
        <tbody>
          {rows.map(({ c, f }) => {
            const t = f?.model?.summary.tiles;
            return (
              <tr key={c.ticker} className="border-b border-rule">
                <td className="py-2">{c.name} <span className="opacity-60">({c.ticker})</span></td>
                <td>{t ? `${t[0].title}: ${fmt(t[0].value)}` : "not modelled"}</td>
                <td>{t ? `${t[1].title}: ${fmt(t[1].value)}` : ""}</td>
                <td>{f?.as_of ?? "–"}</td>
                <td>{f?.model ? (f.model.checks.master ? "all pass" : "FAIL") : "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </main>
  );
}
