"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { PincodeResult } from "@/app/_actions/pincode";

/**
 * Where the customer says they are (CLAUDE.md §5). Persisted, so the choice survives
 * a reload.
 *
 * The stored result is a cache of a server answer, not a source of truth: it decides
 * what the UI shows, and the Server Action re-resolves serviceability before an order
 * is written. A stale localStorage entry can therefore make the page optimistic, never
 * the order.
 */
type LocationState = {
  result: PincodeResult | null;
  /** False until persisted state has been read back, so the first render matches the
   *  server's and does not flash a pincode the server never rendered. */
  hydrated: boolean;
  setResult: (result: PincodeResult) => void;
  clear: () => void;
  markHydrated: () => void;
};

export const useLocationStore = create<LocationState>()(
  persist(
    (set) => ({
      result: null,
      hydrated: false,
      setResult: (result) => set({ result }),
      clear: () => set({ result: null }),
      markHydrated: () => set({ hydrated: true }),
    }),
    {
      name: "afb-location",
      // `hydrated` is a runtime flag, not something to restore from a previous session.
      partialize: (state) => ({ result: state.result }),
      onRehydrateStorage: () => (state) => state?.markHydrated(),
    },
  ),
);

/** True only once persisted state has been read. Guards against hydration mismatch. */
export function useLocationHydrated(): boolean {
  return useLocationStore((state) => state.hydrated);
}

export function useServiceablePincode(): string | null {
  return useLocationStore((state) =>
    state.result?.status === "SERVICEABLE" ? state.result.pincode : null,
  );
}
