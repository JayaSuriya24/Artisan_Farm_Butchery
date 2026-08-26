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
    "Meat with a name, a farm, and a harvest time. Every order carries a batch passport: the farm of origin, diet, " +
    "harvest timestamp, safety lab clearance, and the temperature it has been held at since. Cut to your kitchen's " +
    "exact specification and delivered across Chennai before 9:00 AM.",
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
