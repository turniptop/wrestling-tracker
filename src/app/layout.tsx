import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import "./globals.css";

const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-barlow" });
const cond = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-cond" });

export const metadata: Metadata = { title: "Wrestling results", description: "Match results for Perryville Panther Wrestling", robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body className={`${barlow.variable} ${cond.variable}`}>{children}</body></html>);
}
