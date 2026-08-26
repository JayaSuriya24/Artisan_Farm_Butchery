import Link from "next/link";

/** Segment-level boundary so a malformed order number answers 404, not 200. */
export default function OrderNotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6">
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">Not found</p>
      <h1 className="display mt-3 text-4xl text-ivory">That is not an order number.</h1>
      <p className="mt-4 text-ivory/72">
        Order numbers look like <span className="tabular text-ivory">AFB-7K3M-2291</span>. Check the message we sent
        you, or the box it came in.
      </p>
      <p className="mt-8">
        <Link href="/shop" className="text-ivory underline underline-offset-4">
          Back to the range
        </Link>
      </p>
    </div>
  );
}
