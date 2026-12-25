import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/ibm-plex-sans";
import "./globals.css";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  metadataBase: new URL("https://carter-alton-portfolio.vercel.app"),
  title: { default: `${BRAND.name} · ${BRAND.owner}`, template: `%s · ${BRAND.name}` },
  description: `${BRAND.owner}'s equity research: valuation models and company analysis, every number traced to its model and source.`,
  icons: { icon: "/assets/favicon.svg" },
  openGraph: { siteName: BRAND.name, type: "website" },
};

const NAV = [
  { href: "/", label: "Research" },
  { href: "/credit/", label: "Credit" },
  { href: "/method/", label: "Method" },
  { href: "/notes/", label: "Market Notes" },
  { href: "/resume/", label: "Resume" },
  { href: "/about/", label: "About" },
  { href: "/contact/", label: "Contact" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-CA">
      <body className="min-h-screen antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 bg-paper px-3 py-2">Skip to content</a>
        <header className="site-nav border-b border-rule">
          <div className="mx-auto flex max-w-6xl flex-wrap items-baseline justify-between gap-x-8 gap-y-2 px-5 py-4 sm:px-8">
            <Link href="/" className="serif text-[1.35rem] no-underline">{BRAND.name}</Link>
            <nav aria-label="Main" className="flex flex-wrap gap-x-5 gap-y-1 text-[14px]">
              {NAV.map((n) => <Link key={n.href} href={n.href} className="no-underline text-ink/80 hover:text-claret">{n.label}</Link>)}
            </nav>
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="mx-auto mt-20 max-w-6xl border-t border-rule px-5 py-8 text-[13px] text-muted sm:px-8">
          <p className="font-medium text-ink">{BRAND.disclaimer}</p>
          <p className="mt-1">Built from public information and the author&apos;s own models. Nothing here comes from clients or an employer. © {BRAND.owner}.</p>
        </footer>
      </body>
    </html>
  );
}
