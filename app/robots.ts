import type { MetadataRoute } from "next";
export const dynamic = "force-static";
export default function robots(): MetadataRoute.Robots {
  // The Terminal (Phase 3) is public but kept out of search engines.
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/terminal/", "/api/"] }], sitemap: "https://carter-alton-portfolio.vercel.app/sitemap.xml" };
}
