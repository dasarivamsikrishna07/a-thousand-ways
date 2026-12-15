import type { Metadata, Viewport } from "next";
import { EXPERIENCE } from "@/content/experience";
import { display } from "./fonts";
import "./globals.css";
import "./intro.css";

export const metadata: Metadata = {
  title: EXPERIENCE.title,
  description: EXPERIENCE.subtitle,
  referrer: "no-referrer",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1c1030",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={display.variable}>
      <body>{children}</body>
    </html>
  );
}
