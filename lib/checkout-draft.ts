"use client";

import { useEffect, useState } from "react";
import type { Contact } from "@/lib/schemas/checkout";

/**
 * Checkout details, held per tab for the length of the checkout.
 *
 * Deliberately NOT a fourth Zustand store: §5 names three stores and this is not a
 * fourth piece of application state, it is form continuity across three routes.
 * sessionStorage rather than localStorage because a half-typed delivery address is
 * not something to resurrect a week later, and it should not outlive the tab.
 *
 * Each step is a real route, so the browser back button works between them; this is
 * only what carries the typed values across those navigations.
 */
const KEY = "afb-checkout-draft";

export type CheckoutDraft = Partial<Contact>;

function read(): CheckoutDraft {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw === null ? {} : (JSON.parse(raw) as CheckoutDraft);
  } catch {
    // A corrupt draft is not worth an error page. Start the form empty.
    return {};
  }
}

export function saveCheckoutDraft(draft: CheckoutDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Private browsing can refuse writes. The step still works; only continuity is lost.
  }
}

export function clearCheckoutDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* nothing to do */
  }
}

/** Null until read, so the server render and the first client render agree. */
export function useCheckoutDraft(): CheckoutDraft | null {
  const [draft, setDraft] = useState<CheckoutDraft | null>(null);
  useEffect(() => setDraft(read()), []);
  return draft;
}
