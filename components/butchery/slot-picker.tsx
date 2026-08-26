"use client";

import { useEffect, useState, useTransition } from "react";
import { holdSlot, listSlots, type SlotBoard, type SlotView } from "@/app/_actions/slots";
import { CutoffCountdown } from "@/components/butchery/cutoff-countdown";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabular } from "@/components/ui/tabular";
import { RESERVATION_TTL_MS } from "@/lib/slots";
import { useCartStore } from "@/stores/cart";

/**
 * The slot picker.
 *
 * Selecting a window takes a real ten-minute hold on real capacity, so what the
 * customer sees is what the butchery has. Switching windows releases the previous
 * hold in the same request, so browsing the calendar cannot quietly eat seats.
 *
 * Slots past their cutoff are disabled here AND refused by the Server Action. The
 * disabled state is a courtesy; the action is the boundary.
 */
export function SlotPicker({ pincode }: { pincode: string }) {
  const { reservation, setReservation } = useCartStore();
  const [board, setBoard] = useState<SlotBoard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = () => {
    startTransition(async () => {
      const response = await listSlots({ pincode });
      if (!response.ok) {
        setError(response.error);
        setBoard(null);
        return;
      }
      setError(null);
      setBoard(response.data);
    });
  };

  useEffect(load, [pincode]);

  const choose = (slot: SlotView) => {
    startTransition(async () => {
      const response = await holdSlot({
        slotId: slot.id,
        pincode,
        previousToken: reservation?.token ?? null,
      });
      if (!response.ok) {
        setError(response.error);
        setReservation(null);
        // Capacity moved under us, so the board on screen is stale.
        load();
        return;
      }
      setError(null);
      setReservation(response.data);
    });
  };

  if (board === null) {
    return (
      <div className="space-y-2">
        {error !== null ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : (
          <>
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm text-ivory/58">From {board.hubName}</p>
        {board.nextCutoffMs !== null && (
          <CutoffCountdown startMs={board.nextCutoffMs} label={board.nextCutoffLabel} />
        )}
      </div>

      {error !== null && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}

      {board.days.length === 0 ? (
        <p className="mt-4 text-sm text-ivory/72">No windows are open right now. Try again after 9 pm.</p>
      ) : (
        <ul className="mt-4 space-y-5">
          {board.days.map((day) => (
            <li key={day.dateKey}>
              <h3 className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">{day.dateLabel}</h3>
              <div className="mt-2 grid gap-2">
                {day.slots.map((slot) => {
                  const held = reservation?.slotId === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={slot.bookable ? () => choose(slot) : undefined}
                      aria-disabled={!slot.bookable || undefined}
                      aria-pressed={held}
                      disabled={pending && !held}
                      className={`w-full rounded-[2px] border p-3 text-left transition-colors duration-150 ${
                        !slot.bookable
                          ? "cursor-not-allowed border-steel-line/50 opacity-45"
                          : held
                            ? "border-burgundy-line bg-burgundy-quiet"
                            : "border-control-line bg-steel hover:border-ivory/70"
                      }`}
                    >
                      <span className="flex items-baseline justify-between gap-3">
                        <Tabular className="text-sm font-medium text-ivory">{slot.window}</Tabular>
                        <span className="shrink-0 text-xs text-ivory/58">{slot.kindLabel}</span>
                      </span>
                      <span className="mt-1 block text-xs text-ivory/58">
                        {slot.bookable ? (
                          <>
                            <Tabular>{slot.remaining}</Tabular> of <Tabular>{slot.capacity}</Tabular> left
                          </>
                        ) : (
                          slot.reason
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      )}

      {reservation !== null && (
        <p className="mt-4 border-t border-steel-line pt-3 text-xs text-ivory/58">
          Held for you for {Math.round(RESERVATION_TTL_MS / 60_000)} minutes. Choosing another window releases this one.
        </p>
      )}
    </div>
  );
}
