import type { Metadata } from "next";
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-CA">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
