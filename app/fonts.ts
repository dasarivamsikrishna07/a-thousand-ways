import { Cormorant_Garamond } from "next/font/google";

/**
 * The one web font: an elegant display serif for Latin, Cyrillic and Greek. next/font
 * downloads it at build time and self-hosts it, so the browser never contacts Google.
 * Every other script uses fonts already on the device (see lib/animation/fonts.ts).
 */
export const display = Cormorant_Garamond({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext", "vietnamese"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});
