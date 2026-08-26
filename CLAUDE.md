# Artisan Farm Butchery — Build Spec (binding)

Single-origin boutique meat storefront for Chennai. This file is the contract.
If code contradicts this file, the code is wrong. If this file is silent, ask —
do not invent scope.

## 0. Rules of engagement

1. Work in phases (see `docs/PHASE-0-PLAN.md` §7). Stop at the end of each phase and report.
2. Ask when ambiguous. Never silently pick a default for an underspecified rule.
3. Never delete or overwrite user files. Deletions go to `_ToReview/` with a one-line reason.
   Never run `prisma migrate reset`, `rm -rf`, or `git reset --hard` without asking.
4. Show ~20 representative rows/files before any bulk seed or codemod.
5. No scope invention: no auth, admin panel, i18n infra, analytics, or extra component
   libraries beyond what is listed here.
6. Conventional-commit at the end of each phase. Never commit `.env`.

## 1. Product pillars

Every decision must serve at least one:

| Pillar | Concretely |
| --- | --- |
| Boutique transparency | Batch passport on every item: farm ID, livestock age, feed, dressing timestamp, lab clearance, cold-chain band. Gross vs net dressed weight stated up front. |
| Artisanal culinary cuts | The cut selector is the primary interaction. Cuts named in Tamil culinary terms, never "breast/thigh/drumstick". |
| Cold-chain integrity | Morning-only delivery windows, hard capacity limits, cutoff times. Capacity is physical; the code must never oversell a slot. |

Audience: Chennai households cooking a weekend meal. They know what a *kari kuzhambu*
cut is and will judge us on whether we do too.

## 2. Out of scope — do not build

- Real payments. Mock behind `lib/payments/provider.ts`. No live or test keys committed.
- Real SMS/WhatsApp. Write intents to `NotificationEvent` and log. No Twilio/Gupshup SDK.
- Accounts, passwords, sessions. Guest checkout; orders identified by order number + phone.
- Admin dashboard, inventory sync, delivery routing, reviews, wishlists, coupons.
- Any real PII in seed data. Fictional names, `+91 90000 0xxxx` numbers.

## 3. Domain rules

### 3.1 Money
- Stored and computed as **integer paise**. No floats, no `Decimal` in application code.
- Formatted only at the display edge: `Intl.NumberFormat('en-IN')` -> `₹1,240`.
- Prices are **recomputed on the server** in the Server Action before an order is written.
  A client-sent price is a display artifact and is never trusted. On mismatch, fail the
  action and return the corrected quote.
- `lib/pricing.ts` holds pure functions and is the single source of truth, imported by
  both the client preview and the server action. Pricing logic in a component is a bug.

### 3.2 Weight, yield, and what the customer pays for

`pricingBasis` per product:
- `GROSS` — customer chooses uncleaned weight and pays on it. Country chicken, broiler.
- `NET` — customer chooses dressed weight and pays on it. Mutton (goat, lamb).
- `COUNT` — priced per unit. Eggs. Eggs have **no** cut options; the schema must make
  that impossible to select, not merely hidden in the UI.

Yield chain — cut options compose multiplicatively (bps, 7500 = 75%):

```
netG = chosenG x (styleYield/10000) x (trimYield/10000) x (boneYield/10000)
```

**Resolved (OQ-7):** the chosen weight is the input to the yield chain and the weight
billed, for **both** GROSS and NET. One formula, one code path. Only the label differs —
"1000 g uncleaned" for poultry, "1000 g dressed" for mutton.

**Resolved (OQ-8):** per-kg cut add-ons are charged on the **chosen (billed) weight**, the
same basis as the base price — never on the delivered net weight.

**Resolved (OQ-6):** **no tax line.** Goods are treated as fresh meat, GST-exempt.
`Order.taxPaise` exists and stays 0, rate held as one config constant. Delivery fee assumed
flat Rs 49, waived above Rs 1,500 subtotal, no minimum order — config constants, revisable.

Both numbers are always shown, labelled without euphemism:
*"You pay for 1000 g uncleaned. You receive approx. 720 g cleaned, cut and packed."*
Never show only one.

Fulfilment variance: quote and charge the estimate at order time. Store `estimatedNetG`
and `actualNetG` on `OrderItem`. Beyond +/-5%, the order gets a `weightAdjustmentPaise`
line shown on the confirmation page. Build the field and display now; nothing populates
`actualNetG` yet.

**Resolved (OQ-2): adjustments run in BOTH directions.** A short weight refunds and a
heavy cut charges the difference, so `weightAdjustmentPaise` stays signed and
unconstrained. This creates obligations the UI must meet, not just a schema shape:
checkout needs explicit consent copy stating that the final charge may differ by more
than 5 % either way, the payment provider interface needs a re-authorisation path, and
COD needs a stated doorstep rule. Do not ship the purchase flow without all three.

### 3.3 Cut options — three groups, exactly one selection each for weight-based products

**`CULINARY_STYLE`**

| Code | English | Tamil | Notes | Yield bps |
| --- | --- | --- | --- | --- |
| `BIRYANI` | Biryani cut | பிரியாணி வெட்டு | Large bone-in shoulder/leg, ~60-70 g each | 7800 |
| `CHUKKA` | Chukka cut | சுக்கா வெட்டு | Small boneless bits for dry roast | 5200 |
| `KUZHAMBU` | Kari kuzhambu cut | கறி குழம்பு வெட்டு | Balanced bone-in with marrow | 8200 |
| `NENJU_ELUMBU` | Nenju elumbu | நெஞ்சு எலும்பு | Rib/breast bones for soup | 6800 |
| `KEEMA` | Keema / kola grade mince | கீமா | Twice-minced, for kola urundai | 6000 |

**Resolved (OQ-9):** `EERAL_BOTI` is **not** a cut style. A 100 % yield with no price of
its own meant selecting it billed carcass rate for a kilo of offal. Liver and offal are
their own products — `salem-black-eeral-boti` and `naattukozhi-eeral` — carrying the
spec's Tamil `ஈரல், பொடி` verbatim (OQ-10 confirmed as written). Five culinary styles.

**`FAT_TRIM`:** `LEAN` 9400 · `BALANCED` 10000 (default) · `RICH` 10000 (keeps fat cap)

**`BONE_RATIO`:** `STANDARD` 10000 (default) · `EXTRA_MARROW` 10000 yield, +Rs 40/kg ·
`BONELESS` 6500 bps, +Rs 120/kg

Compatibility: `NENJU_ELUMBU` is mutton and country-chicken only; broiler has no
`EXTRA_MARROW`. Model explicitly via `CutOption.compatibleSpecies`,
validate in Zod, and **disable rather than hide** incompatible choices in the UI with a
short reason on hover/focus.

**Tamil terms are fixed.** Use the labels above verbatim. Do not invent, transliterate
differently, or machine-translate new ones. If a term is needed that isn't here, ask.

**Pending (OQ-15):** `FAT_TRIM` and `BONE_RATIO` have no Tamil in the spec and the six
terms are coming from the user. `CutOption.labelTa` is nullable and those rows hold null
until they arrive — the cut builder renders English for those two groups meanwhile. Do
not fill them in.

### 3.4 Delivery slots and cutoffs
- Timezone is `Asia/Kolkata`, always. Store all timestamps in UTC. All business-day logic
  goes through `lib/time.ts`, which owns IST conversion. `new Date()` must not appear in a
  component or a Server Action — inject a clock so tests can freeze time.
- Standard slots: next-day `06:00-07:30` and `07:30-09:00` IST. Cutoff `21:00 IST` the
  previous evening.
- Sunday Morning Feast: Sunday `06:00-08:30` IST. Cutoff `20:00 IST` Saturday. Higher
  capacity. Opens for booking the preceding Wednesday.
- Capacity per hub per slot: 40 standard, 90 Sunday.
- Reservation flow: selecting a slot creates a `SlotReservation` with a 10-minute TTL.
  Placing the order converts it; expiry releases it. The capacity decrement happens inside
  a transaction, with `reservedCount < capacity` enforced **by the database** (conditional
  update + CHECK constraint), never by a read-then-write in application code.
  Test: 50 concurrent reservations against a 40-capacity slot -> exactly 40 succeed.
- A slot past its cutoff is not merely styled as unavailable; the Server Action rejects it.

### 3.5 Pincode and hub mapping

Seed values — **unverified, flagged to the business** (see open question OQ-3):
- **Adyar Hub** (south-central): 600020 Adyar, 600090 Besant Nagar, 600028 R. A. Puram,
  600041 Thiruvanmiyur, 600004 Mylapore
- **Anna Nagar Hub** (north-west): 600040 Anna Nagar, 600102 Anna Nagar West,
  600010 Kilpauk, 600017 T. Nagar, 600034 Nungambakkam
- **OMR Hub** (IT corridor + ECR): 600096 Perungudi, 600097 Thoraipakkam,
  600119 Sholinganallur, 600130 Navalur, 600115 Neelankarai, 600100 Madipakkam

`PincodeArea`: `areaName`, `hubId`, `transitMinutes`, `isServiceable`, `codEnabled`.

Guard behaviour: the pincode gate blocks **adding to cart**, not browsing. Someone in
Coimbatore reads the whole story and every product page, and is told plainly we don't
deliver there yet, with a notify-me capture. Blocking the front door on first paint is the
fast-commerce pattern this brief rejects.

## 4. Data model

Prisma + PostgreSQL (`provider = "postgresql"` from the start, local Docker Postgres).
Never develop on SQLite and migrate later.

Models: `Hub`, `PincodeArea`, `Farm`, `Product`, `CutOption`, `ProductCutOption`, `Batch`,
`DeliverySlot`, `SlotReservation`, `Order`, `OrderItem`, `NotificationEvent`.

- `Product`: `slug` unique, `nameEn`, `nameTa`, `species` (`GOAT`|`LAMB`|`COUNTRY_CHICKEN`|
  `BROILER`|`EGG`), `pricingBasis`, `pricePerKgPaise` or `pricePerUnitPaise`,
  `minGrossG`/`maxGrossG`/`stepG`, `story` (long-form provenance), `isActive`.
- `Batch`: `batchCode` unique, `farmId`, `livestockAgeMonths`, `feedNotes[]`, `harvestedAt`,
  `dressedAt`, `coldChainMinC`/`coldChainMaxC`, `labCertNumber`, `antibioticResidue`
  (`NONE_DETECTED`), `certifiedAt`, `sellableUntil`. Age is stored in **months** per
  OQ-14, so a 38-42 day broiler reads "1 month"; the product copy states the day count
  in prose. Product page shows the current batch;
  expired batches remain queryable for past orders.
  **Resolved (OQ-5):** the cold-chain reading is a **per-batch recorded value** — `currentTempC`
  (Int, tenths of a degree: 31 = 3.1 C) + `tempRecordedAt`. No live feed. If null, the strip
  shows the band with no marker and reads "reading pending". It never invents a value.
- `OrderItem` **snapshots** everything: product name, unit price, each selected cut's code +
  label + price delta, computed gross and estimated net. Never join to live
  `Product`/`CutOption` to render a historical order.
- `Order.status`: `PENDING_PAYMENT`|`CONFIRMED`|`IN_BUTCHERY`|`OUT_FOR_DELIVERY`|
  `DELIVERED`|`CANCELLED`. `paymentMethod`: `UPI`|`CARD`|`NETBANKING`|`COD`.
  COD requires `phoneVerifiedAt` (mock OTP `123456` in dev, documented in README).
- Unique `(slotId, orderId)`; index `PincodeArea.pincode`, `Order.orderNumber`,
  `Batch.batchCode`.
- Order numbers human-readable and non-sequential-looking: `AFB-7K3M-2291`.

Seed: 16 products across all five species (four goat, two lamb, three country chicken,
two broiler, three egg, two offal), 3 farms, 3 hubs, ~20 pincodes, 14 days of
slots, 4 example orders in different statuses. Copy must be specific — real Tamil Nadu
farm-village names, actual feed descriptions, plausible ages. **Lorem is a failure.**

## 5. Architecture and conventions

- Next.js 15 App Router, TypeScript `strict: true`. No `any`, no non-null assertions.
- **Never add a `loading.tsx` beside a page that calls `notFound()`.** The Suspense
  boundary flushes the shell before the page resolves, so the response is HTTP 200 and
  the 404 is lost. Verified by bisection against production builds; raising `notFound()`
  from `generateMetadata` does not help either. `/shop` keeps its skeleton because it
  never calls `notFound()`. See `_ToReview/README.md`.
- Server Components by default. `"use client"` only on interactive leaves: cut builder,
  cart drawer, pincode input, slot picker. **A page is never a client component.**
- Server Actions in `app/_actions/`, one file per domain. Every action:
  Zod-parse -> validate business rules -> recompute money -> transact -> `revalidatePath`.
  Return `{ ok: true, data } | { ok: false, error, fieldErrors? }`. Never throw to the client.
- Zustand: `useCartStore` (persisted, **selection IDs and grams only, never prices**),
  `useLocationStore` (persisted pincode + hub), `useCutBuilderStore` (ephemeral, per-PDP).
  Rehydrate carefully to avoid hydration mismatch.
- Zod schemas in `lib/schemas/`, shared by client validation and server actions.
  One schema, two consumers.
- Vitest for `lib/pricing.ts`, `lib/yield.ts`, `lib/slots.ts`, `lib/time.ts`. UI untested.
- Directories: `app/(storefront)/`, `app/(checkout)/`, `components/ui/`,
  `components/butchery/`, `lib/`, `prisma/`.

## 6. Design direction

Reference world: a working butchery — enamel and stainless steel, kraft paper, ice,
hand-stamped tags, a chalked slate board. Not a farmhouse Pinterest board.

```
--slate-black   #14161A   page ground, dominant surface
--steel         #2B3138   raised surfaces, cards, nav
--steel-line    #3D454E   hairlines, dividers, input borders
--kraft         #EDE4D3   paper — batch passports and receipts ONLY
--ivory         #F7F4EE   primary text on dark
--burgundy      #7A2231   brand accent, sparingly (CTA, active state)
--cold-blue     #4E90AE   cold-chain and temperature signals ONLY, never decorative
--stamp-gold    #B08D57   certification stamps ONLY
```

`--cold-blue` and `--stamp-gold` are **semantic, not decorative**. Blue on anything that
isn't a temperature or cold-chain fact is wrong. That constraint is what makes the cold
chain read as data rather than styling.

Type: Fraunces (display serif, headings + product names), Inter (UI), IBM Plex Mono
(weights, temperatures, batch codes, prices — tabular figures so numbers don't jitter as
the customizer updates), Noto Sans Tamil set **one step larger** than adjacent Latin.

Signature element: the batch passport as a physical butcher's tag on kraft paper, slightly
rotated, with a stamped lab-clearance seal and a cold-chain temperature strip. It is the
one expressive place. Everything else stays quiet: 2-4px radii, 8pt spacing grid, generous
whitespace. No gradients, no glassmorphism, no emoji, no pill-shaped everything.

Motion: 150-250ms ease-out on state changes; one orchestrated moment — the net-weight
number counting as the customizer updates. Respect `prefers-reduced-motion`.

Copy: plain, specific, active voice. "Choose your cut", not "Customize Your Experience".
Errors say what happened and what to do. No exclamation marks, no "delicious", no stacked
marketing adjectives.

Quality floor (unannounced): responsive to 360px, visible keyboard focus, WCAG AA contrast,
cut builder is a proper ARIA radiogroup, price/weight updates announced via `aria-live="polite"`.

## 7. Module acceptance criteria

**Pincode guard** — Serviceable pincode shows hub, transit estimate, next available slot.
In-Chennai-but-uncovered shows a clear non-serviceable state with notify-me. Non-6-digit
rejected at the field. Choice persists across reload. Browsing never blocked; add-to-cart is.

**Catalog & PDP** — Filterable by species and culinary style. PDP shows the batch passport
above the fold on desktop. Cut builder updates gross, net and price within one frame with
no layout shift. Incompatible options disabled with a stated reason. Eggs render a quantity
stepper and no cut builder at all.

**Batch passport** — Renders every field from §4. Cold-chain band shows the 2°C-4°C range
with the current reading inside it. Lab clearance shows certificate number and date. If a
product's batch is missing, the component fails loudly in dev and degrades to "batch data
pending" in prod — it never renders fabricated data.

**Slot engine** — Slots past cutoff visually disabled *and* rejected server-side. Countdown
to next cutoff live and IST-correct. The 50-concurrent test yields exactly 40 successes.
Reservation expiry frees capacity.

**Cart & checkout** — Drawer shows each item's cut selections in full, gross and net weights,
add-ons itemized. Checkout is three steps with browser-back working correctly between them.
Server recomputes the total and blocks mismatches. COD requires mock OTP. Confirmation page
shows order number, slot, hub, full item breakdown; reachable later at
`/orders/[orderNumber]` with the phone number as a check.

## 8. Definition of done

```
pnpm typecheck   # zero errors, zero `any`
pnpm lint        # clean
pnpm test        # pricing, yield, slots, time — all green
pnpm build       # clean production build
```

Plus `README.md`: setup, env vars, seeding, the mock OTP code, and a "decisions and
assumptions" section listing everything chosen that the spec didn't specify.

## 9. Open questions

Tracked in `docs/OPEN-QUESTIONS.md`. Blocking items must be answered before the phase
that consumes them. Never guess one closed.
