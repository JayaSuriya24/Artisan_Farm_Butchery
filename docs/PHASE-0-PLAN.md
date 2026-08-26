# Phase 0 — Recon and Build Plan

Status: **awaiting approval.** No application code written.

Environment verified: Node v26.5.0, pnpm 9.15.9, Docker 28.3.2 (daemon up),
Postgres 16.14 available locally but stopped. Working directory was empty; `git init` run.

---

## 1. Stack decisions

| Choice | Decision | Why |
| --- | --- | --- |
| Framework | Next.js 15 App Router, React 19 | Specified. |
| DB | Postgres 17 via `docker-compose.yml`, port 5433 | Spec forbids SQLite. Port 5433 avoids colliding with the Homebrew Postgres 16 already installed. |
| ORM | Prisma 6 | Specified. Raw SQL used for the two things Prisma cannot model: the slot capacity CHECK constraint and the conditional-update reservation. |
| State | Zustand 5 + `persist` middleware | Specified. |
| Validation | Zod 4 | Specified. |
| Tests | Vitest 3 | Specified. Two projects: `unit` (node, pure lib) and `db` (real Postgres, concurrency test). |
| Styling | Tailwind v4 with `@theme` tokens, no component library | Tailwind v4's CSS-first `@theme` lets the palette live as real CSS custom properties, so the semantic-colour rule is enforceable by grep. No shadcn — spec forbids extra component libraries; `components/ui/` is hand-built. |
| Fonts | `next/font/google` — Fraunces, Inter, IBM Plex Mono, Noto Sans Tamil | See §3. |
| Dates | **No date library.** `lib/time.ts` owns a hardcoded +05:30 offset. | India has never observed DST and IST is a fixed UTC+05:30. A tz database dependency buys nothing here and adds a moving part to the one module where correctness is load-bearing. A test asserts the offset assumption explicitly so the decision is visible if it ever changes. |

Risk: Node 26 is newer than Next 15's tested matrix. Mitigation: pin an `.nvmrc` to Node 22 LTS
and verify `pnpm build` in Phase 1 before any real code exists. If Node 26 is clean, keep it.

---

## 2. Proposed file tree

```
.
├── CLAUDE.md                        # binding spec (§1–§9)
├── README.md                        # Phase 8
├── docker-compose.yml               # postgres:17-alpine, port 5433
├── .env.example                     # committed; .env is gitignored
├── .nvmrc
├── docs/
│   ├── PHASE-0-PLAN.md              # this file
│   ├── OPEN-QUESTIONS.md            # live question log, blocking flags
│   └── DESIGN-TOKENS.md             # §3 below, expanded
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   │   └── *_init/migration.sql     # + hand-added CHECK constraints
│   └── seed/
│       ├── index.ts                 # orchestrator, idempotent, --sample flag
│       ├── farms.ts                 # 3 farms, real TN village names
│       ├── hubs.ts                  # 3 hubs + ~21 pincodes
│       ├── cut-options.ts           # the §3.3 tables, verbatim
│       ├── products.ts              # 12–16 products, long-form story copy
│       ├── batches.ts               # one live batch per product + expired ones
│       ├── slots.ts                 # 14 days × 3 hubs
│       └── orders.ts                # 4 orders across 4 statuses
├── lib/
│   ├── time.ts                      # IST, Clock injection, cutoffs, business days
│   ├── yield.ts                     # bps composition, gross↔net
│   ├── pricing.ts                   # quote construction, all paise
│   ├── slots.ts                     # availability, cutoff evaluation, labels
│   ├── money.ts                     # paise formatting at the display edge only
│   ├── order-number.ts              # AFB-XXXX-NNNN generator
│   ├── db.ts                        # Prisma singleton
│   ├── clock.ts                     # Clock type + systemClock + fixedClock
│   ├── payments/
│   │   └── provider.ts              # PaymentProvider interface + MockProvider
│   └── schemas/
│       ├── cut-selection.ts
│       ├── cart.ts
│       ├── pincode.ts
│       ├── checkout.ts
│       └── order-lookup.ts
├── app/
│   ├── layout.tsx                   # fonts, tokens, <html lang="en">
│   ├── globals.css                  # @theme token block
│   ├── _actions/
│   │   ├── pincode.ts               # resolve, notify-me capture
│   │   ├── quote.ts                 # authoritative cart quote (cart shows no client price)
│   │   ├── slots.ts                 # reserve / release / list
│   │   ├── checkout.ts              # place order, mock OTP, mock payment
│   │   └── orders.ts                # lookup by number + phone
│   ├── (storefront)/
│   │   ├── page.tsx                 # home / the story
│   │   ├── shop/page.tsx            # catalog + filters (searchParams-driven, RSC)
│   │   ├── products/[slug]/page.tsx # PDP
│   │   └── layout.tsx               # nav, cart drawer mount, pincode chip
│   ├── (checkout)/
│   │   ├── checkout/
│   │   │   ├── details/page.tsx     # step 1
│   │   │   ├── slot/page.tsx        # step 2
│   │   │   └── payment/page.tsx     # step 3
│   │   └── layout.tsx               # stripped nav
│   └── orders/[orderNumber]/page.tsx
├── components/
│   ├── ui/                          # Button, Field, Radio, Stepper, Drawer, Tag,
│   │                                #   Countdown, TabularNumber, Skeleton
│   └── butchery/
│       ├── batch-passport.tsx       # the signature element
│       ├── cold-chain-strip.tsx     # only place --cold-blue is allowed
│       ├── cut-builder.tsx          # "use client", ARIA radiogroup ×3
│       ├── weight-dial.tsx          # "use client"
│       ├── yield-readout.tsx        # "You pay for X / You receive approx Y", aria-live
│       ├── pincode-gate.tsx         # "use client"
│       ├── slot-picker.tsx          # "use client"
│       ├── cart-drawer.tsx          # "use client"
│       └── product-card.tsx         # RSC
├── stores/
│   ├── cart.ts                      # IDs + grams only
│   ├── location.ts
│   └── cut-builder.ts
└── tests/
    ├── pricing.test.ts
    ├── yield.test.ts
    ├── slots.test.ts
    ├── time.test.ts
    └── db/reservation-concurrency.test.ts   # 50 → exactly 40
```

---

## 3. Design token sheet

### 3.1 Colour

| Token | Hex | Allowed on | Forbidden on |
| --- | --- | --- | --- |
| `--slate-black` | `#14161A` | page ground | — |
| `--steel` | `#2B3138` | cards, nav, raised surfaces | — |
| `--steel-line` | `#3D454E` | hairlines, dividers, input borders | fills |
| `--kraft` | `#EDE4D3` | batch passport, receipts, order confirmation paper | buttons, nav, cards |
| `--ivory` | `#F7F4EE` | body text on dark | large fills |
| `--burgundy` | `#7A2231` | primary CTA, active state | body text (fails AA on slate) |
| `--cold-blue` | `#4E90AE` | temperature values, cold-chain band, slot-window icon | anything not a temperature or cold-chain fact |
| `--stamp-gold` | `#B08D57` | lab-clearance seal, certification marks | hover states, dividers, headings |

Derived, still named: `--ivory-70` `rgb(247 244 238 / .70)` secondary text ·
`--ivory-45` tertiary/meta · `--burgundy-hover` `#8E2A3B` ·
`--danger` `#C0523F` (errors only — deliberately distinct from burgundy so a failed
action never reads as a CTA) · `--kraft-ink` `#3A3128` (text *on* kraft).

Contrast, verified before Phase 4 ships: ivory on slate-black 15.4:1 · ivory on steel 11.1:1 ·
ivory-70 on slate-black ~10.5:1 · ivory on burgundy 8.6:1 · cold-blue on slate-black 5.9:1 ·
stamp-gold on kraft 3.1:1 (**decorative seal only, never carries text meaning alone** —
the certificate number sits in kraft-ink beside it).

Enforcement: an ESLint `no-restricted-syntax` rule plus a `pnpm lint:tokens` grep that fails
if `cold-blue` or `stamp-gold` appears outside `components/butchery/cold-chain-strip.tsx`
and `batch-passport.tsx`. The semantic rule is only real if it is mechanical.

### 3.2 Type

- **Fraunces** for headings and product names. Chosen over Instrument Serif because Fraunces
  is variable on an optical-size axis (`opsz`) plus `SOFT` and `WONK` axes — one family
  covers a 48px hero and a 20px product name without the small sizes going spindly, and its
  drawing comes out of mid-century commercial lettering, which sits closer to a stamped
  butcher's tag than to a fashion masthead. Instrument Serif is display-only at a single
  weight and would have forced a second serif for text sizes.
- **Inter** for UI, labels, body.
- **IBM Plex Mono** for weights, temperatures, batch codes, prices. Chosen over JetBrains
  Mono for its slab-inflected, drafting-instrument feel, which matches the stainless/enamel
  reference. Tabular by construction, so the net-weight counter cannot jitter.
- **Noto Sans Tamil**, always **one step larger** than adjacent Latin (a Latin 14px label
  pairs with 16px Tamil). Applied via a `.ta` utility so it can never be forgotten by hand.
  All four load through `next/font/google` with `display: swap` and real fallback stacks.

Scale (8pt grid): 12 / 14 / 16 / 18 / 20 / 24 / 32 / 40 / 56.
Radii: 2px controls, 4px cards, 0px on the kraft tag (paper has no radius).
Spacing: multiples of 8, with 4 permitted inside dense controls only.

### 3.3 Motion
150ms ease-out for hover/focus, 250ms for panel and drawer transitions. One orchestrated
moment: net-weight tweens between values on cut change. Everything wrapped in a
`useReducedMotion` guard that snaps to the final value rather than shortening the duration.

---

## 4. Domain logic contracts (Phase 3)

```ts
// lib/clock.ts
type Clock = { now(): Date }              // injected everywhere; no bare new Date()

// lib/time.ts   — IST is a fixed UTC+05:30; no DST, ever.
IST_OFFSET_MIN = 330
istWallClock(utc: Date): { y; m; d; hh; mm; weekday }
utcFromIst(y, m, d, hh, mm): Date
istDayStart(utc: Date): Date
addIstDays(utc: Date, n: number): Date

// lib/yield.ts  — pure bps arithmetic, integer grams out
composeYieldBps(...bps: number[]): number         // multiplicative, rounded once at the end
netGrams(chosenG: number, yieldBps: number): number

// lib/pricing.ts — every field integer paise
quoteLine(input: {
  pricePerKgPaise; chosenG; yieldBps; addOnsPerKgPaise[]; pricingBasis
}): { basePaise; addOnPaise; linePaise; estimatedNetG }
quoteCart(lines): { subtotalPaise; deliveryPaise; totalPaise }   // fee rule blocked on OQ-6

// lib/slots.ts
cutoffFor(slot, clock): Date
isBookable(slot, clock): { ok: true } | { ok: false; reason: 'PAST_CUTOFF' | 'FULL' | 'NOT_YET_OPEN' }
nextCutoff(slots, clock): { slot; msRemaining }
```

Reservation concurrency, the one piece that must not live in application code:

```sql
UPDATE "DeliverySlot"
   SET "reservedCount" = "reservedCount" + 1
 WHERE id = $1 AND "reservedCount" < capacity
RETURNING "reservedCount";
-- 0 rows affected = full. Plus, as a backstop against any future code path:
ALTER TABLE "DeliverySlot" ADD CONSTRAINT slot_capacity_check
  CHECK ("reservedCount" >= 0 AND "reservedCount" <= capacity);
```

`tests/db/reservation-concurrency.test.ts` fires 50 `Promise.all` reservations at a
capacity-40 slot on a real Postgres and asserts exactly 40 `ok` and `reservedCount = 40`.

---

## 5. Two architectural consequences worth flagging now

1. **The cart drawer cannot compute its own prices.** `useCartStore` holds selection IDs and
   grams only, and pricing logic may not live in a component. So the drawer renders weights
   and selections from local state, and calls a `quoteCart` Server Action for every money
   figure, with a skeleton while it resolves. This is the correct reading of the spec and it
   also means the cart total can never drift from the server's — but it does mean the drawer
   has a loading state, which is a visible design consequence, not just an internal one.

2. **`app/_actions/quote.ts` is shared by PDP, drawer, and checkout.** One quote function,
   three callers, so the mismatch check in §3.1 compares like with like.

---

## 6. Seed data sourcing

Farms will be named for real Tamil Nadu villages with genuine livestock traditions
(e.g. Kodaikanal-belt and Sivagangai-district smallholdings), with feed described concretely
— native grain mix, herbal forage, kitchen-scrap-free rearing — and plausible ages per
species (country chicken 6–8 months, broiler 38–42 days, goat 9–14 months). Before the bulk
seed runs in Phase 2, ~20 representative rows are printed for sanity check, per rule 4.
Farm names are fictional operations placed in real villages; no real business is named.

---

## 7. Phase plan and stop points

| # | Phase | Ends with | Blocked by |
| --- | --- | --- | --- |
| 0 | Recon and plan | This document. **Stop.** | — |
| 1 | Scaffold + schema + migration | ✅ Done — Postgres up, 2 migrations applied, 24 sample rows + 6 constraint probes printed | — |
| 2 | Seed data | ✅ Done — 14 products, 3 farms, 21 pincodes, 99 slots, 4 orders; Studio serves | — |
| 3 | Domain logic + tests | ✅ Done — 119 tests green, incl. 50-against-40 concurrency on real Postgres | — |
| 4 | Design system + PDP vertical slice | ✅ Done — tokens, primitives, PDP end to end; no overflow at 360/390/430 | — |
| 5 | Catalog, pincode guard, batch passport | ✅ Done — filterable catalogue, gate with notify-me, passport shipped in phase 4 | — |
| 6 | Cart drawer + slot picker | ✅ Done — server-quoted drawer, real 10-minute holds, all four slot states | — |
| 7 | Checkout + mock payment + confirmation | ✅ Done — three routed steps, six server refusals verified, kraft receipt | — |
| 8 | Polish | ✅ Done — 10 contrast failures fixed, 55 route/width checks clear, README with assumptions ledger | — |

Each phase ends with a conventional commit and a stop for review.
