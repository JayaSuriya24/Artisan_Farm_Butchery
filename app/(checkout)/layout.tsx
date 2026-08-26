import Link from "next/link";

/** Stripped chrome: no nav, no cart button, nothing to wander off into mid-purchase. */
export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-[2px] focus:bg-ivory focus:px-4 focus:py-2 focus:text-slate-black"
      >
        Skip to content
      </a>
      <header className="border-b border-steel-line">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="display text-lg leading-none text-ivory">
            Artisan Farm Butchery
          </Link>
          <span className="text-xs uppercase tracking-[0.08em] text-ivory/58">Checkout</span>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {children}
      </main>
    </div>
  );
}
