import Link from "next/link";
import { PincodeGate } from "@/components/butchery/pincode-gate";

/**
 * Storefront chrome. A Server Component, as every layout and page on this site is —
 * "use client" belongs on interactive leaves only (CLAUDE.md §5).
 */
export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-[2px] focus:bg-ivory focus:px-4 focus:py-2 focus:text-slate-black"
      >
        Skip to content
      </a>

      <header className="border-b border-steel-line bg-steel/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="display text-lg leading-none text-ivory">
            Artisan Farm Butchery
          </Link>
          <div className="flex items-center gap-4">
            <nav aria-label="Main" className="flex items-center gap-5 text-sm text-ivory/72">
              <Link href="/shop" className="transition-colors duration-150 hover:text-ivory">
                Shop
              </Link>
            </nav>
            {/* Shows where we deliver, never blocks the page behind it. */}
            <PincodeGate compact />
          </div>
        </div>
      </header>

      <main id="main">{children}</main>

      <footer className="mt-24 border-t border-steel-line">
        <div className="mx-auto max-w-6xl px-4 py-10 text-sm text-ivory/46 sm:px-6">
          <p>Single-origin meat from named Tamil Nadu farms. Delivered across Chennai before nine.</p>
        </div>
      </footer>
    </div>
  );
}
