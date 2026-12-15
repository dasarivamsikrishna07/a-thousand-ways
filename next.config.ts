import type { NextConfig } from "next";

/**
 * Static export for GitHub Pages.
 *
 * The site is served from https://<user>.github.io/a-thousand-ways/, so production builds set
 * PAGES_BASE_PATH=/a-thousand-ways (see .github/workflows/pages.yml). Locally it defaults to "",
 * so `npm run dev` still works at http://localhost:3000/.
 */
const basePath = (process.env.PAGES_BASE_PATH ?? "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  assetPrefix: basePath || undefined,
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  // Exposed to client code so hand-written public-folder paths (icons, audio) get the prefix too.
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
