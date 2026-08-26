# Open questions

`BLOCKING` items must be answered before the phase named. `ASSUMED` items have a stated
default I will proceed on if you say nothing — but the default is written down so it is
visible, not silent.

---

## From your §9

### OQ-1 — Pricing basis per species · BLOCKING Phase 1
GROSS for country chicken and broiler, NET for goat and lamb, COUNT for eggs, as specified.
Confirm this matches how the business actually quotes. It changes every displayed number.

### OQ-2 — Weight variance policy · BLOCKING Phase 1
±5% tolerance with a post-dispatch `weightAdjustmentPaise` line. Two sub-questions:
(a) is 5% the real tolerance, and (b) can an overage be **charged**, or is the adjustment
refund-only? Charging after the fact against a card the customer already authorised is a
different consent problem from refunding, and it changes both the schema (does
`weightAdjustmentPaise` need a sign constraint?) and the confirmation-page copy.

### OQ-3 — Pincode list · SOFT-BLOCKING Phase 2
The 21 pincodes in §3.5 are your best guess at hub assignment, and I have not verified them
against real serviceability. I will seed them as given and mark the seed file with a
`// UNVERIFIED — see OQ-3` header so nobody mistakes it for business truth. Flag before
production.

### OQ-4 — Yield factors · BLOCKING Phase 1
The bps values are plausible, not measured. I will seed them as given, but they should come
from the butchery's actual yield data before launch. Confirm you want them stored per
`CutOption` row (editable data) rather than as code constants — I plan on data, so a
correction later is a seed update and not a deploy.

### OQ-5 — Cold-chain temperature · **RESOLVED 2026-08-25**
**Answer: (b) per-batch recorded value.** `Batch` gains `currentTempC` (Int, tenths of a
degree, e.g. 31 = 3.1°C — same integer discipline as paise) and `tempRecordedAt`. The
passport strip renders the 2–4°C band with the recorded reading plotted inside it and the
recording time beside it. If `currentTempC` is null the strip shows the band with no marker
and the label "reading pending" — it never invents a value.

<details><summary>original question</summary>

Is the reading (a) a live feed, (b) a per-batch recorded value logged at dressing/dispatch,
or (c) a static compliance claim of "2–4°C"? The component design differs materially:
(a) needs a polling endpoint and a stale-data state, (b) needs `currentTempC` +
`tempRecordedAt` on `Batch` and reads as a measurement, (c) is a band with no reading and
the §7 criterion "current reading inside it" cannot be met honestly. I will not fabricate
a reading, so this decides the schema.
</details>

---

## Found while reading the spec closely

### OQ-6 — Delivery fee, minimum order, and tax · **PARTLY RESOLVED 2026-08-25**
**Tax answered: no tax line.** Goods treated as fresh meat, GST-exempt. `Order.taxPaise`
still exists and stays 0, with the rate held as a single config constant so a reversal is a
one-line change rather than a migration; no tax row renders while the rate is 0.

**Still open — delivery fee and minimum order.** ASSUMED default until you say otherwise:
flat ₹49 delivery, waived above ₹1,500 subtotal, no minimum order value. Both live as
config constants, not magic numbers.

<details><summary>original question</summary>

Nothing in the spec defines an order total beyond line items. Three gaps:
- **Delivery fee** — flat, per-hub, free above a threshold, or none?
- **Minimum order value** — any? If yes, is it enforced at cart or at checkout?
- **GST** — fresh unbranded meat is exempt in India, but pre-packaged and labelled meat
  attracts 5%. We wrap, label and batch-stamp every item, which is closer to the taxable
  reading than the exempt one. This is a tax-position question, not an engineering one, and
  I am not qualified to decide it. Tell me: no tax line, or a 5% line?

`Order` needs `subtotalPaise` / `deliveryFeePaise` / `taxPaise` / `totalPaise` either way —
I will add all four and set the unused ones to 0 rather than migrate later.
</details>

### OQ-7 — What the yield chain applies to for NET-basis products · **RESOLVED 2026-08-25**
**Answer: the chosen weight is the input to the yield chain and the weight billed, for both
GROSS and NET.** One formula, one code path. Only the label differs: "1000 g uncleaned" for
poultry, "1000 g dressed" for mutton. The §3.2 readout stays honest in both cases.

<details><summary>original question</summary>

This one changes every number on every mutton page, and I think the spec is genuinely
ambiguous. §3.2 defines NET as "customer chooses **dressed** weight, pays on that weight",
and separately gives `netG = grossG × yields`.

For a GROSS product that is clear: choose 1000 g uncleaned, pay for 1000 g, receive ~720 g.

For mutton, "dressed weight" is already post-dressing — so does the cut yield then apply
*below* it (choose 1000 g dressed, pay for 1000 g, receive ~820 g after a kuzhambu cut), or
is the chosen 1000 g the **delivered** weight and we cut from a larger piece to land there?
The word "net" is doing two different jobs in the same section.

**My proposal:** the chosen weight is always the input to the yield chain and always the
weight billed; only the *label* changes — "1000 g uncleaned" for GROSS, "1000 g dressed" for
NET. One code path, one formula, and the §3.2 readout stays honest in both cases. But this
is your call, because the alternative reading means mutton prices are ~20% different.

### OQ-8 — Are the per-kg add-ons charged on gross or net weight? · **RESOLVED 2026-08-25**
**Answer: on the chosen (billed) weight**, the same basis as the base price. A 1000 g
boneless order carries the full ₹120 regardless of yield.

<details><summary>original question</summary>

`EXTRA_MARROW` is +₹40/kg and `BONELESS` is +₹120/kg. Per kg of which weight? On a 1000 g
boneless chukka order (0.65 × 0.52 = 33.8% yield) the difference is ₹120 vs ₹41 — not a rounding argument.

**My proposal:** charge add-ons on the **chosen (billed) weight**, same basis as the base
price, because that is the number the customer selected and can see. Charging deboning on
the delivered weight means the surcharge shrinks as the yield drops, which inverts the
labour it is meant to price.
</details>

### OQ-9 — Is `EERAL_BOTI` a cut style or its own product? · BLOCKING Phase 1
It sits in `CULINARY_STYLE` with a 10000 bps yield, but the note says "sold separately".
Those don't reconcile: as a style on a goat product, selecting it means the customer buys
1 kg of goat and receives 1 kg of liver and offal, which is not what a butcher would sell.

Options: (a) it's a `CULINARY_STYLE` option and the note just means it's priced differently
— then it needs its own per-kg price, not a yield; (b) it's really a separate `Product` per
species and doesn't belong in the style group; (c) it's an add-on, not a style. I'd model it
as (b), but it's a merchandising decision, so I'm not choosing.

### OQ-10 — The Tamil label for `EERAL_BOTI` looks wrong · BLOCKING Phase 2
§3.3 gives **ஈரல், பொடி** for "Eeral & boti". **பொடி** (*podi*) means *powder*. Offal/boti in
Tamil culinary use is **பொட்டி** (*potti*). As written the tag reads "liver, powder", which
is exactly the tell §6 warns about — the sign that nobody who reads Tamil looked at the page.

Your spec says the Tamil terms are fixed and that I must ask rather than transliterate, so I
am asking rather than fixing it. Confirm **ஈரல், பொட்டி**, or give me the term you want.
All five other labels check out and I will use them verbatim.

### OQ-11 — Do standard slots also run on Sunday morning? · BLOCKING Phase 3
The Sunday Morning Feast is 06:00–08:30, which overlaps both standard windows. On a Saturday
evening, does the customer see three Sunday slots or one? Two readings:
(a) Sunday has **only** the Feast slot (my assumption — it reads like a distinct occasion
with its own capacity and its own earlier cutoff), or (b) all three run and the Feast is an
additional premium option. The 20:00 vs 21:00 cutoff split makes (a) more likely, since two
different cutoffs for the same morning is a support burden.

### OQ-12 — Phone verification scope · ASSUMED
§4 ties `phoneVerifiedAt` to COD only. **Assumption:** UPI/card/netbanking skip OTP; only COD
requires it. Say so if you want OTP on every order.

### OQ-13 — Notify-me capture destination · ASSUMED
The pincode guard's notify-me has nowhere specified to go. **Assumption:** it writes a
`NotificationEvent` row (type `PINCODE_WAITLIST`, carrying pincode + phone) rather than a new
model, since §2 already routes all notification intents there and §5 forbids scope invention.

---

## Found while building phase 1

### OQ-14 — `livestockAgeMonths` cannot describe a broiler honestly · DECIDED, confirm
§4 specifies `livestockAgeMonths` as an integer. A broiler is slaughtered at 38–42 days,
which rounds to "1 month" — and the batch passport is the transparency pillar, so a bird
41 days old must not be labelled the same as one 60 days old.

**Built as:** `Batch.livestockAgeDays Int`, with the display layer choosing the honest unit
per species — days for broiler, months for goat, lamb and country chicken. This renames a
field the spec named, which is why it is flagged rather than assumed silently. Say the word
and I will restore `livestockAgeMonths`.

### OQ-15 — No Tamil labels exist for the FAT_TRIM and BONE_RATIO groups · BLOCKING Phase 4
§3.3 fixes the Tamil for the six `CULINARY_STYLE` options and forbids inventing new terms.
It gives no Tamil at all for `LEAN`, `BALANCED`, `RICH`, `STANDARD`, `EXTRA_MARROW` or
`BONELESS` — but the cut builder shows all three groups side by side, so two of them would
sit there in English while the first is bilingual.

**Built as:** `CutOption.labelTa` is nullable and those six rows carry `null`, rendering
English-only. I drafted Tamil for them, then removed it: a guessed label is precisely the
tell §6 warns about, and worse than no label. I need the six terms from you, or your
decision that those two groups stay English.

### OQ-16 — Delivery fee and minimum order value · ASSUMED (carried from OQ-6)
Still unanswered. Proceeding on flat ₹49, waived above ₹1,500 subtotal, no minimum, all as
config constants.

---

## Phase 2 notes

### OQ-9 — `EERAL_BOTI` seeded as specified, and it prices wrongly · BLOCKING before launch
Still unanswered, so it is seeded verbatim: a `CULINARY_STYLE` option at 10000 bps,
compatible with goat, lamb and country chicken. The consequence is now concrete and
visible in the catalogue — selecting Eeral & boti on a 1 kg Salem Black curry share
bills ₹920 for 1 kg of liver and offal at carcass prices, because a 100 % yield with no
price of its own is what the spec describes.

That is a live mispricing, not a modelling nicety. Three ways out:
(a) give the option its own per-kg price rather than a yield — the schema would need a
`pricePerKgOverridePaise` on `CutOption`; (b) make it a separate `Product` per species,
which is how a butcher actually sells offal and my recommendation; (c) drop it from the
style group entirely. Changing it later is a seed edit, not a migration, under (b) or (c).

### OQ-15 (extended) — Tamil product names
`Product.nameTa` is required by §4, so the fourteen products carry Tamil names. These use
ordinary vocabulary — ஆட்டுக்கறி, நாட்டுக்கோழி, காடை முட்டை — rather than the fixed
culinary-cut terms, so the risk is lower than inventing a cut name. They should still be
read by a Tamil speaker before launch. Two I am least sure of: **ஆட்டு முன்னங்கால்** for
mutton shoulder and **முதிர்ந்த நாட்டுக்கோழி** for the mature soup hen.

### OQ-17 — Egg cold chain is not the meat cold chain · DECIDED, confirm
§6 and §7 describe a 2–4 °C band. Eggs are not held at 2–4 °C; they are held around
8–15 °C, and refrigerating them at meat temperature causes condensation on the shell when
they come out. The three egg products therefore carry an 80–150 (8.0–15.0 °C) band and the
passport renders whatever band the batch holds rather than a hardcoded 2–4 °C. Say if you
would rather show one band across the whole catalogue.

### OQ-18 — Prices are plausible, not quoted · BLOCKING before launch
Every price in `prisma/seed/data/products.ts` is my estimate of Chennai boutique retail
for 2026, in the same category as the yield factors of OQ-4. Nothing here came from the
business.

---

## Phase 3 notes

### OQ-11 — Sunday windows · PROCEEDING ON THE STATED ASSUMPTION
Still unanswered, so `SUNDAY_REPLACES_STANDARD = true` in `lib/slots.ts`: a Sunday
carries only the Feast. A test asserts the consequence that actually matters — a single
service morning never advertises two different cutoffs. Flipping the constant switches
the behaviour in both the seed generator and the runtime engine, since they now share
one rule set.

### OQ-19 — Cutoff boundary is exclusive · DECIDED, confirm
At exactly 21:00:00.000 IST a standard slot is closed, not open. The spec says "cutoff
21:00" without saying which side the boundary falls on. Exclusive is the safer reading:
a customer tapping at the stroke of the cutoff gets an honest refusal rather than a race
against the server's clock, and the butchery's cut-off list is fixed the moment the
clock strikes rather than a second later.

---

# Decision round — 2026-08-25

Asked one by one, answered by the user. Applied in the corrections pass before phase 4.

| # | Question | Answer | Effect |
| --- | --- | --- | --- |
| OQ-1 | Pricing basis per species | Confirmed as specified | none |
| OQ-2 | Weight variance direction | **Both directions** | `weightAdjustmentPaise` stays signed. Creates three UI obligations — see below |
| OQ-4 | Yield factors | Placeholders, flag in README | README section in phase 8 |
| OQ-9 | Offal modelling | **Its own product per species** | `EERAL_BOTI` removed from `CULINARY_STYLE`; two offal products added; 5 styles not 6 |
| OQ-10 | ஈரல், பொடி | **Keep as written** | Used verbatim on the new offal product |
| OQ-11 | Sunday windows | **Feast only** | Confirms the build; no change |
| OQ-14 | Livestock age unit | **Restore `livestockAgeMonths`** | Migration written by hand to convert rather than drop data |
| OQ-15 | Tamil for trim and bone | **User will supply six terms** | `labelTa` stays null; builder renders English for those groups until they land |
| OQ-16 | Delivery fee | Confirmed ₹49 / ₹1,500 / no minimum | none |
| OQ-17 | Egg cold-chain band | **Parked** | Per-product band stays; nothing changed |
| OQ-18 | Prices | Placeholders, flag in README | README section in phase 8 |
| OQ-19 | Cutoff boundary | **Closed at 21:00:00.000** | Confirms the build; no change |
| — | Stray phase 1 product | **Delete** | Removed with its 12 menu rows and 1 batch |
| — | Next 16 / TS 7 | **Stay on Next 15** | none |

## Still open

### OQ-15 — six Tamil terms, WAITING ON YOU · blocks the cut builder's Tamil
`LEAN`, `BALANCED`, `RICH`, `STANDARD`, `EXTRA_MARROW`, `BONELESS`. Until they arrive
`CutOption.labelTa` is null for those rows and the builder renders English for the trim
and bone groups. Dropping them in later is a one-file seed edit — no migration, no
component change.

### OQ-2 consequences — three things the purchase flow now owes
Charging an overage after the fact is a consent problem, not only an accounting one.
Phase 7 must deliver all three or the flow should not ship:
1. **Checkout consent copy** stating plainly that the final charge may differ from the
   quote by more than 5 % in either direction, and by how much at most.
2. **A re-authorisation path** on `lib/payments/provider.ts`, since the original
   authorisation covers the quoted amount only.
3. **A COD rule** — the rider cannot renegotiate at the door, so either the adjustment
   is settled before dispatch or COD orders are refund-only in practice.

### OQ-17 — parked
Egg batches keep their 8.0–15.0 °C band and meat keeps 2.0–4.0 °C. Raise it again before
launch if one band across the catalogue is wanted.

### OQ-3 — pincode hub assignment, still unverified
### Lamb offal — deliberately absent
Offal products cover goat and country chicken. Mecheri flocks are smaller and the volume
looked thin for a third line. Say if lamb offal should exist.

---

## Phase 8 notes

### OQ-20 — The Phase 0 contrast figures were estimates, and ten were wrong · RESOLVED
`docs/PHASE-0-PLAN.md` §3.1 quoted ratios I had not computed. `scripts/check-contrast.mjs`
now computes all 21 pairs and runs inside `pnpm lint`. Ten failed on first run:

| Pair | Was | Now |
| --- | --- | --- |
| tertiary text on steel | 3.84 | 5.13 (alpha 46% → 58%) |
| tertiary text on slate | 4.34 | 6.21 |
| error text on steel | 2.83 | 4.56 (`--color-danger` lightened) |
| error text on slate | 3.90 | 6.29 |
| cold-blue on kraft | 2.81 | 4.56 (`--color-cold-blue-ink`) |
| passport labels on kraft | 3.97 | 4.67 (alpha 66% → 72%) |
| control borders on steel | 1.35 | 3.02 (`--color-control-line`) |
| control borders on slate | 1.86 | 4.16 |
| selected-state border | 1.81 | 3.74 (`--color-burgundy-line`) |
| lab seal on kraft | 2.45 | 3.04 (`--color-stamp-gold` darkened) |

The hairline `--color-steel-line` was deliberately kept at 1.35:1 and is not checked
against 3:1. WCAG 1.4.11 governs borders that identify a control; dividers and section
rules are decoration. Splitting the token kept the design quiet where it could be and
made it legible where it had to be.

### OQ-15 — still the only thing blocking a complete build
The six Tamil terms for `FAT_TRIM` and `BONE_RATIO`. Everything else is shipped.

---

## Copy round — 2026-08-26

### OQ-21 — "live cold-chain history" · CHANGED, confirm
The supplied home-page copy read "…safety lab clearance, and live cold-chain history."
OQ-5 settled that a batch carries **one recorded reading with a timestamp**, not a feed
and not a history. The page now says "the temperature it has been held at since", which
is what the passport can actually show.

To use the original wording honestly, one of these has to happen first:
(a) `Batch` gains a temperature *series* rather than a single `currentTempC`, or
(b) the reading becomes a live feed, which is the option explicitly declined at OQ-5.
Say the word and I will restore the phrase — it is a one-line change — but the page
would then be promising something the batch passport underneath it cannot evidence.

### OQ-22 — Casual Tamil on the home page · WRITTEN BY ME, needs a native reader
Requested directly, so written rather than deferred. Spoken register, with the English
loanwords a Chennai speaker would actually use (பேட்ச் பாஸ்போர்ட், லேப், டெலிவரி):

> **கறிக்கு ஒரு பேரு, ஒரு பண்ணை, ஒரு வெட்டுன நேரம்.**
>
> ஒவ்வொரு ஆர்டரோடயும் ஒரு பேட்ச் பாஸ்போர்ட் வரும் — எந்த பண்ணை, என்ன தீவனம், எப்போ
> வெட்டுனோம், லேப் சான்று, எவ்வளவு குளிர்ல வெச்சிருக்கோம், எல்லாமே அதுல இருக்கும். உங்க
> சமையலுக்கு எப்படி வேணுமோ அப்படியே வெட்டி, சென்னை முழுக்க காலை 9 மணிக்கு முன்னாடி டெலிவரி.

Choices worth a second opinion: **வெட்டுன நேரம்** for "harvest time" — the everyday
butchery word, chosen over a literal rendering of "harvest"; **தீவனம்** for feed, which
is standard but slightly formal against the rest, where **தீனி** would be more colloquial;
and **எவ்வளவு குளிர்ல வெச்சிருக்கோம்** for cold chain, phrased as a plain question
rather than a calque of "cold chain", which has no natural Tamil equivalent.

This does not close OQ-15 — the six cut-option terms are still needed.

### OQ-23 — `.ta` overrides Tailwind size utilities · FIXED, now mechanical
`.ta` sets `font-size: 1.12em` and is declared after Tailwind's utilities, so a `text-*`
class on the same element was silently discarded. The first bilingual heading rendered
Tamil *smaller* than the English beneath it — the exact inversion of the rule in §6.
Sizes now sit on the container and `.ta` scales from them, and
`scripts/lint-tokens.mjs` fails the build if the two are ever combined again.
