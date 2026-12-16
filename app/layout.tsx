import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { existsSync } from "node:fs";
import path from "node:path";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Close Table", template: "%s · Close Table" },
  description: "Plan the room. Fill the next one. An AI-assisted planner for executive dinners. A personal concept prepared for LemonEdge.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

// Optional logo: drop a file at /public/brand/lemonedge-logo.png to show it in the header.
const hasLogo = existsSync(path.join(process.cwd(), "public", "brand", "lemonedge-logo.png"));

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={figtree.variable}>
      <body>
        <AppShell hasLogo={hasLogo}>{children}</AppShell>
      </body>
    </html>
  );
}
