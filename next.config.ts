import type { NextConfig } from "next";

// The legacy pages kept from the old site (memos, notes, experience, about, resume, contact) are copied into
// public/ by scripts/prepare_public.mjs. Folder URLs like /about/ are rewritten to their index.html.
const LEGACY = ["notes", "experience", "about", "resume", "contact"];

const config: NextConfig = {
  trailingSlash: true,
  outputFileTracingIncludes: { "/api/prices": ["./data/**/*.json"] },
  async rewrites() {
    return LEGACY.flatMap((d) => [{ source: `/${d}/`, destination: `/${d}/index.html` }]).concat(
      [{ source: "/notes/:slug/", destination: "/notes/:slug/index.html" }],
    );
  },
  async redirects() {
    return [
      // old URLs from the static site, so resume and LinkedIn links keep working
      { source: "/memos/", destination: "/credit/", permanent: true },
      { source: "/memos/index.html", destination: "/credit/", permanent: true },
      { source: "/models/", destination: "/credit/#models", permanent: true },
      { source: "/projects/", destination: "/credit/", permanent: true },
      { source: "/research/", destination: "/#coverage", permanent: false },
    ];
  },
};
export default config;
