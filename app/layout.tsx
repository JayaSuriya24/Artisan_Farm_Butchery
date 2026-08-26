import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Artisan Farm Butchery",
  description:
    "Single-origin, antibiotic-free poultry and mutton, cut to Tamil Nadu culinary specification and delivered in early-morning cold-chain windows.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
