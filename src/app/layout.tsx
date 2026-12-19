import type { Metadata, Viewport } from "next";
import { Fraunces, IBM_Plex_Sans, Plus_Jakarta_Sans } from "next/font/google";
import Navbar from "@/components/Navbar";
import ContactFooter from "@/components/ContactFooter";
import SpotifyVinylPlayer from "@/components/SpotifyVinylPlayer";
import { profile } from "@/data/portfolio";
import "./globals.css";

// Editorial serif for headings, the original site's Plus Jakarta Sans for body copy.
const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  axes: ["SOFT", "opsz"],
  display: "swap",
});
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: `${profile.fullName} | ${profile.handle}`, template: `%s | ${profile.shortName}` },
  description: profile.seoDescription,
  authors: [{ name: profile.fullName }],
  icons: { icon: profile.favicon },
};

export const viewport: Viewport = {
  themeColor: "#1b1816",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-theme="studio"
      className={`${display.variable} ${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-background text-foreground">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-overlay focus:rounded-full focus:bg-lantern focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          Skip to content
        </a>
        <Navbar />
        <main id="main">{children}</main>
        <ContactFooter />
        <SpotifyVinylPlayer />
      </body>
    </html>
  );
}
