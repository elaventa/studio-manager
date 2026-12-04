import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { DISPLAY_PREFS_SCRIPT } from "@/lib/display-prefs";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Studio Manager",
  description: "Consent forms, client records and follow-ups for studios",
  robots: { index: false, follow: false }, // private app
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the display-settings script below sets
    // data-* attributes on <html> before React loads.
    <html lang="en" className={`${geistSans.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Applies this device's text size, contrast and motion choices
            before the first paint, so the page never jumps. */}
        <script dangerouslySetInnerHTML={{ __html: DISPLAY_PREFS_SCRIPT }} />
      </head>
      <body className="min-h-full text-zinc-900">{children}</body>
    </html>
  );
}
