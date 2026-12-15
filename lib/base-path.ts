/**
 * The path the site is served under: "" locally, "/a-thousand-ways" on GitHub Pages.
 * Set at build time from PAGES_BASE_PATH (see next.config.ts).
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Prefixes an absolute public-folder path ("/audio/x.mp3") with the base path. */
export function withBasePath(path: string): string {
  return path.startsWith("/") && !path.startsWith("//") ? `${BASE_PATH}${path}` : path;
}
