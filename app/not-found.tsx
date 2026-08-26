import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-4 py-16 sm:px-6">
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">Not found</p>
      <h1 className="display mt-3 text-4xl text-ivory">That page is not here.</h1>
      <p className="mt-4 text-ivory/72">
        It may have been a product we no longer carry, or a mistyped order number.
      </p>
      <div className="mt-8 flex flex-wrap gap-5 text-sm">
        <Link href="/shop" className="text-ivory underline underline-offset-4">
          Browse the range
        </Link>
        <Link href="/" className="text-ivory/72 underline underline-offset-4 hover:text-ivory">
          Back to the start
        </Link>
      </div>
    </div>
  );
}
