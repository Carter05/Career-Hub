import type { MetadataRoute } from "next";
import { loadCoverage } from "@/lib/coverage";

const BASE = "https://carter-alton-portfolio.vercel.app";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["/", "/credit/", "/method/", "/notes/", "/experience/", "/about/", "/resume/", "/contact/", "/memos/are.html", "/memos/cni.html", "/memos/gva.html", "/memos/nvda.html", "/memos/strl.html"];
  const research = loadCoverage().companies.filter((c) => c.status === "published").map((c) => `/research/${c.ticker.toLowerCase()}/`);
  return [...pages, ...research].map((p) => ({ url: BASE + p }));
}
