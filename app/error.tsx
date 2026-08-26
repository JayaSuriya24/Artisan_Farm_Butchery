"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/**
 * Errors say what happened and what to do (CLAUDE.md §6). No stack, no apology, no
 * "oops" — and the digest is shown because it is the one thing worth reading back to
 * someone on the phone.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[storefront]", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-4 py-16 sm:px-6">
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">Something broke</p>
      <h1 className="display mt-3 text-4xl text-ivory">We could not load that.</h1>
      <p className="mt-4 text-ivory/72">
        Nothing has been charged and nothing has been ordered. Try again, and if it keeps happening the reference below
        will help us find it.
      </p>
      {error.digest !== undefined && (
        <p className="tabular mt-3 text-sm text-ivory/58">Reference {error.digest}</p>
      )}
      <div className="mt-8">
        <Button onClick={reset}>Try again</Button>
      </div>
    </div>
  );
}
