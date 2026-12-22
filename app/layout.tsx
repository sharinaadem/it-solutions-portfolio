import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { site } from "@/data/site";
import "./globals.css";

const text = localFont({ src: "./fonts/figtree.woff2", variable: "--font-text", weight: "300 900", display: "swap" });
const head = localFont({ src: "./fonts/adem-soft.woff2", variable: "--font-head", weight: "400", display: "swap" });

const title = `${site.name}, IT solutions for business`;

export const metadata: Metadata = {
  // Next adds the subfolder itself, so only the domain goes here.
  metadataBase: new URL(new URL(site.url).origin),
  title,
  description: site.description,
  openGraph: { title, description: site.description, siteName: site.name, type: "website", locale: "en_PH" },
  twitter: { card: "summary_large_image", title, description: site.description },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${text.variable} ${head.variable}`}>
      <body>{children}</body>
    </html>
  );
}
