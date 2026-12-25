import type { Metadata } from "next";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import { BRAND } from "@/lib/brand";
import { loadCoverage } from "@/lib/coverage";
import { macro } from "@/lib/terminal";
import { Chrome } from "./components/Chrome";
import { MacroStrip } from "./components/MacroStrip";

// Public but kept out of search engines (robots.txt also disallows /terminal/).
export const metadata: Metadata = {
  title: { default: `${BRAND.terminal} · ${BRAND.name}`, template: `%s · ${BRAND.terminal}` },
  robots: { index: false, follow: false },
};

export default function TerminalLayout({ children }: { children: React.ReactNode }) {
  const companies = loadCoverage().companies.map((c) => ({ ticker: c.ticker, name: c.name, kind: c.kind }));
  const m = macro();
  return (
    <div className="term">
      <Chrome companies={companies} brand={BRAND.name}>
        <MacroStrip series={m.series} updated={m.updated} />
      </Chrome>
      <main id="main" className="mx-auto max-w-[1500px] px-3 pb-10 pt-4 sm:px-5">{children}</main>
      <footer className="mx-auto max-w-[1500px] border-t px-3 py-5 text-[12px] sm:px-5" style={{ borderColor: "var(--t-line)", color: "var(--t-muted)" }}>
        <p><b style={{ color: "var(--t-text)" }}>{BRAND.disclaimer}</b> Figures marked <span className="tag model">model</span> come from the author&apos;s Excel models;
          <span className="tag computed ml-1">computed</span> figures are calculated here from model inputs. Nothing here comes from clients or an employer.</p>
        <p className="mt-1 dim">Press <kbd>Ctrl</kbd> <kbd>K</kbd> for the command palette, <kbd>?</kbd> for shortcuts. <a href="/" style={{ color: "var(--t-cyan)" }}>Back to Research</a></p>
      </footer>
    </div>
  );
}
