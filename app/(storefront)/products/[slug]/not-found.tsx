import Link from "next/link";

/**
 * A segment-level boundary, not just the root one.
 *
 * With only app/not-found.tsx, notFound() from this page rendered the right content
 * but left the response at HTTP 200 — a discontinued product would have looked live
 * to a crawler or an uptime check. A boundary in the segment that calls notFound()
 * sets the status correctly.
 */
export default function ProductNotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6">
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">Not found</p>
      <h1 className="display mt-3 text-4xl text-ivory">We do not carry that.</h1>
      <p className="mt-4 text-ivory/72">
        It may have been a seasonal cut, or a mistyped address. The current range is always here.
      </p>
      <p className="mt-8">
        <Link href="/shop" className="text-ivory underline underline-offset-4">
          Browse the range
        </Link>
      </p>
    </div>
  );
}
