# Artisan Farm Butchery

A single-origin boutique meat storefront for Chennai: ethically farm-reared,
antibiotic-free poultry and mutton, cut to Tamil Nadu culinary specification and
delivered in early-morning cold-chain windows.

The binding specification is [`CLAUDE.md`](CLAUDE.md). Where this README and that
file disagree, that file wins.

---

## Setup

Requires Node 20.9+ (a `.nvmrc` pins 22 LTS), pnpm 9, and Docker.

```bash
pnpm install
cp .env.example .env          # nothing secret in it; .env is gitignored
pnpm db:up                    # Postgres 17 in Docker, host port 5433
pnpm db:migrate               # applies migrations, including the CHECK constraints
pnpm db:seed                  # 16 products, 3 farms, 21 pincodes, 99 slots, 4 orders
pnpm dev
```

Port 5433 rather than 5432: a Homebrew `postgresql@16` may already hold the default.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Application database. |
| `SHADOW_DATABASE_URL` | Needed by `prisma migrate dev` for its shadow database. |
| `TEST_DATABASE_URL` | Isolated database for the slot-concurrency suite. Without it those tests skip loudly rather than silently. |
| `MOCK_OTP_CODE` | The code the COD phone-verification step accepts. Defaults to `123456`. |

There are no payment keys, live or test. Payments are mocked behind
[`lib/payments/provider.ts`](lib/payments/provider.ts).

### The mock OTP is `123456`

Cash on delivery requires a verified phone number. In development, `requestOtp` writes
a `NotificationEvent` row, logs the code to the server console, and **any COD order is
accepted with `123456`**. There is no SMS integration and no Twilio or Gupshup SDK —
notification intents are written to the database and logged, per the brief.

---

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | The usual. |
| `pnpm typecheck` | `tsc --noEmit`, strict, no `any`, no non-null assertions. |
| `pnpm lint` | ESLint, plus the semantic-colour check, plus the contrast check. |
| `pnpm lint:tokens` | Fails if `--cold-blue` or `--stamp-gold` is used outside the two components allowed to. |
| `pnpm lint:contrast` | Computes WCAG ratios for all 21 token pairs and fails below threshold. |
| `pnpm test` | Vitest, 210 tests: pricing, yield, slots, time, money, clock, schemas, payments, order numbers, plus the DB concurrency and read-model suites. |
| `pnpm db:up` / `db:down` | Docker Postgres. |
| `pnpm db:migrate` / `db:generate` / `db:studio` | Prisma. |
| `pnpm db:seed` | Full seed. Add `--dry` to print the preview and write nothing. |
| `pnpm db:verify` | Prints representative rows and probes eight CHECK constraints. |

### Definition of done

```
pnpm typecheck   # zero errors
pnpm lint        # clean
pnpm test        # 210 passing
pnpm build       # clean production build
```

---

## How it is put together

**Money is integer paise everywhere.** No floats, no `Decimal`. It becomes a string in
exactly one module, [`lib/money.ts`](lib/money.ts), at the display edge. Three
invariants live in Postgres rather than in application code, because application code
is where invariants get forgotten:

- **Slot capacity.** A seat is claimed in one SQL statement — a CTE runs the
  conditional `UPDATE ... WHERE reservedCount < capacity` and the same statement
  inserts the reservation. A `CHECK` backstops any future path that forgets.
- **The money identity.** `total = subtotal + delivery + tax + weightAdjustment`,
  enforced on write.
- **Eggs cannot have cut options.** `ProductCutOption` carries the product's
  `pricingBasis` and joins via a composite foreign key to `Product(id, pricingBasis)`,
  paired with `CHECK (productPricingBasis <> 'COUNT')`. A cut option on an egg is not
  hidden — it is unrepresentable.

`pnpm db:verify` attempts all three violations and five more, and reports which
constraint refused each.

**IST is a hardcoded UTC+05:30.** India has never observed daylight saving, and
[`lib/time.ts`](lib/time.ts) owns every conversion. No timezone library: the one module
where a bug is expensive is also the one where the rule never changes, and the
assumption is asserted by a test rather than left implicit. A machine in another
timezone still computes Chennai cutoffs correctly — that was verified incidentally,
since this was built on a machine set to `America/Chicago`.

**Pricing has one definition and two consumers.** [`lib/pricing.ts`](lib/pricing.ts) is
imported by the client preview and by the Server Action, so the number the customer
sees and the number the server writes come from the same expression. The seed uses it
too, so a seeded order and a live one cannot disagree about arithmetic.

**The cart stores selections, never prices.** Which means the drawer has a loading
state, because every figure in it comes from the server. That is the trade, and it
buys a cart total that cannot drift from what checkout charges.

---

## Decisions and assumptions

Everything below was chosen because the specification did not say. Items marked
**UNVERIFIED** are placeholder data that must come from the business before launch.
The full question log is [`docs/OPEN-QUESTIONS.md`](docs/OPEN-QUESTIONS.md).

### Answered by the client during the build

| Decision | Choice |
| --- | --- |
| Yield chain input for NET products | The chosen weight is the input and the weight billed, for GROSS and NET alike. Only the label differs. |
| Per-kg cut add-ons | Charged on the chosen weight, not the delivered weight. |
| Cold-chain reading | A per-batch recorded value, not a live feed. Null renders as "reading pending". |
| Tax | No tax line; goods treated as fresh meat, GST-exempt. `taxPaise` exists and stays 0. |
| Weight variance | **Both directions** — a shortfall refunds, a heavy cut charges the difference. |
| Offal | Its own product per species, not a cut style. |
| Sunday | Only the Sunday Morning Feast runs; no standard windows. |
| Livestock age | Stored in months, per the spec. |
| Framework | Next.js 15, not 16. |

### Chosen by me, and reversible

- **Delivery fee** — flat ₹49, waived above a ₹1,500 subtotal, no minimum order. Config
  constants in `lib/pricing.ts`.
- **The cutoff boundary is exclusive.** At exactly 21:00:00.000 IST a window is closed,
  not open. A customer tapping at the stroke gets an honest refusal rather than a race
  against the server clock.
- **`PAST_CUTOFF` outranks `FULL`.** A window that is both closed and full reports
  closed — telling someone a shut window is "fully booked" invites them to wait.
- **Yields compose with a single rounding**, not one per step. The two differ on 59
  real weight-and-cut combinations, by a gram the customer can see on the readout.
- **A pincode maps to exactly one hub** (`PincodeArea.pincode` is unique). If an area
  ever needs splitting between hubs, that becomes a decision rather than a silent bug.
- **Order lookup fails identically** for a wrong phone number and a non-existent order,
  so order numbers cannot be enumerated.
- **Checkout details live in `sessionStorage`**, not a fourth Zustand store. The brief
  names three stores, and a half-typed address is form continuity, not application
  state.
- **Eggs carry an 8–15 °C cold-chain band**, not the 2–4 °C meat band. Refrigerating
  eggs at meat temperature condenses water on the shell. Raised as OQ-17 and parked.
- **`--color-control-line` is separate from `--color-steel-line`.** WCAG 1.4.11 wants
  3:1 on borders that identify a control; a quiet hairline is 1.35:1 on steel. Dividers
  keep the hairline, controls get the heavier line.

### UNVERIFIED data — do not ship without checking

- **UNVERIFIED — every product price.** All 16 are my estimate of Chennai boutique
  retail, not a quote from the business.
- **UNVERIFIED — every yield factor.** The basis points came from the brief, which
  states they are plausible rather than measured. They should come from the butchery's
  own yield data. They live in `CutOption` rows, so correcting them is a seed edit.
- **UNVERIFIED — pincode-to-hub assignment and transit times.** Best guesses at
  serviceability, flagged in `prisma/seed/data/hubs.ts`.
- **UNVERIFIED — Tamil product names.** These use ordinary vocabulary rather than the
  fixed culinary-cut terms, but should be read by a Tamil speaker. The two I am least
  sure of are **ஆட்டு முன்னங்கால்** (mutton shoulder) and **முதிர்ந்த நாட்டுக்கோழி**
  (mature soup hen).
- **Farms are fictional operations in real places.** Kannivadi in Dindigul, Mecheri in
  Salem, Paramathi-Velur in Namakkal are real; the breeds — Salem Black goat, Mecheri
  sheep — are genuine registered Tamil Nadu breeds. The businesses are invented.

### Still open

- **The six Tamil terms for the `FAT_TRIM` and `BONE_RATIO` groups.** The brief fixes
  Tamil for the culinary styles only. `CutOption.labelTa` is nullable and those six
  rows hold `null`, so the cut builder renders English for those two groups. A guessed
  label is exactly the tell the brief warns about, and worse than none. Supplying them
  is a one-file seed edit — no migration, no component change.
- **The COD rule for weight overages.** Since adjustments run both ways, and a rider
  cannot renegotiate at the door, the mock payment provider refuses to re-authorise a
  COD reference. Either the adjustment is settled before dispatch, or COD is
  refund-only in practice. The business has to choose.

---

## Not built, on purpose

Real payments, real SMS or WhatsApp, user accounts, an admin dashboard, inventory sync,
delivery routing, reviews, wishlists and coupons are all out of scope per the brief.
`actualNetG` exists on `OrderItem` and the weight-adjustment line renders, but nothing
populates it yet — that is post-butchery work.
