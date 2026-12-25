import Link from "next/link";
import { BRAND } from "@/lib/brand";

const NAV = [
  { href: "/", label: "Research" },
  { href: "/credit/", label: "Credit" },
  { href: "/method/", label: "Method" },
  { href: "/notes/", label: "Market Notes" },
  { href: "/resume/", label: "Resume" },
  { href: "/about/", label: "About" },
  { href: "/contact/", label: "Contact" },
  { href: "/terminal/", label: "Terminal" },
];

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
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
    </>
  );
}
