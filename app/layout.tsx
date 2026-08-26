import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Mono, Inter, Noto_Sans_Tamil } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-fraunces",
  axes: ["SOFT", "WONK"],
});

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
});

const notoTamil = Noto_Sans_Tamil({
  subsets: ["tamil"],
  display: "swap",
  variable: "--font-noto-tamil",
});

export const metadata: Metadata = {
  title: {
    default: "Artisan Farm Butchery",
    template: "%s · Artisan Farm Butchery",
  },
  description:
    "Single-origin, antibiotic-free poultry and mutton from named Tamil Nadu farms, cut to your kitchen's specification and delivered in early-morning cold-chain windows across Chennai.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable} ${plexMono.variable} ${notoTamil.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
