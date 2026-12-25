import type { NextConfig } from "next";

const config: NextConfig = {
  // The repo also holds the old static site (site/), Python scripts and Excel files: only app/ is the Next.js app.
  outputFileTracingIncludes: { "/api/prices": ["./data/**/*.json"] },
};
export default config;
