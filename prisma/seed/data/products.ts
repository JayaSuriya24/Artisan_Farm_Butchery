/**
 * Fourteen products across all five species.
 *
 * Prices are integer paise per kilogram (weight-based) or per unit (COUNT), and are
 * plausible Chennai boutique-retail figures for 2026 — they are not quotes from the
 * business. Confirm before launch, along with OQ-1 on pricing basis.
 *
 * Tamil product names use ordinary vocabulary — ஆட்டுக்கறி, நாட்டுக்கோழி, முட்டை —
 * rather than the fixed culinary-cut terms of §3.3. They should still be read by a
 * Tamil speaker before launch; see the note on OQ-15.
 */

export type ProductSeed = {
  slug: string;
  nameEn: string;
  nameTa: string;
  species: "GOAT" | "LAMB" | "COUNTRY_CHICKEN" | "BROILER" | "EGG";
  pricingBasis: "GROSS" | "NET" | "COUNT";
  farmCode: string;
  pricePerKgPaise?: number;
  pricePerUnitPaise?: number;
  unitLabel?: string;
  minGrossG?: number;
  maxGrossG?: number;
  stepG?: number;
  minUnits?: number;
  maxUnits?: number;
  shortDescription: string;
  story: string;
  sortOrder: number;
};

export const PRODUCTS: readonly ProductSeed[] = [
  // ---------------------------------------------------------------- goat (NET)
  {
    slug: "salem-black-mutton-curry-share",
    nameEn: "Salem Black mutton — curry share",
    nameTa: "சேலம் கருப்பு ஆட்டுக்கறி",
    species: "GOAT",
    pricingBasis: "NET",
    farmCode: "MECHERI",
    pricePerKgPaise: 92_000,
    minGrossG: 500,
    maxGrossG: 3000,
    stepG: 250,
    shortDescription:
      "A proportionate share of the dressed carcass — shoulder, leg, rib and neck in the ratio they come off the animal.",
    story:
      "Salem Black is a registered goat breed of Salem district, black-coated and short-eared, " +
      "grazed here on the Cauvery bank commons below Mettur. A curry share is what a butcher " +
      "hands you when you ask for kari without naming a part: shoulder, leg, rib and neck in " +
      "roughly the proportion they exist on the animal, so a kuzhambu gets both the meat that " +
      "holds shape and the bone that carries the gravy. Animals are between nine and fourteen " +
      "months. You choose dressed weight and pay on it; the cut you select then determines what " +
      "reaches you after trimming, and both numbers are shown before you add to the cart.",
    sortOrder: 1,
  },
  {
    slug: "salem-black-mutton-leg",
    nameEn: "Salem Black mutton leg",
    nameTa: "ஆட்டுத் தொடை",
    species: "GOAT",
    pricingBasis: "NET",
    farmCode: "MECHERI",
    pricePerKgPaise: 104_000,
    minGrossG: 500,
    maxGrossG: 2500,
    stepG: 250,
    shortDescription: "Hind leg — the densest muscle on the animal, and the one that takes a biryani cut best.",
    story:
      "The hind leg carries the least connective tissue and the most solid muscle, which is why " +
      "it costs more per kilo than a curry share and why it is what you want when the pieces have " +
      "to stay intact under a dum. Cut biryani style it gives large bone-in pieces that survive an " +
      "hour of sealed cooking. Cut chukka it gives clean boneless bits, though you pay for that in " +
      "yield — a boneless chukka lands near a third of the weight you started with, which the " +
      "readout will tell you before you commit.",
    sortOrder: 2,
  },
  {
    slug: "salem-black-mutton-ribs",
    nameEn: "Salem Black mutton ribs",
    nameTa: "ஆட்டு விலா",
    species: "GOAT",
    pricingBasis: "NET",
    farmCode: "MECHERI",
    pricePerKgPaise: 88_000,
    minGrossG: 500,
    maxGrossG: 2000,
    stepG: 250,
    shortDescription: "Rib rack, bone-in. For chops, and for the elumbu rasam that follows them.",
    story:
      "Ribs are the cheapest good cut on a goat and the one most often wasted. Bone-in they make " +
      "chaaps; the same rack ordered as nenju elumbu gives the rib and breast bones on their own, " +
      "which is what an elumbu rasam is built from. Because so much of the weight is bone, the " +
      "yield on a rib order looks low against a leg — that is the bone doing its job, not a " +
      "trimming loss, and the passport states the ratio rather than burying it.",
    sortOrder: 3,
  },
  {
    slug: "salem-black-mutton-shoulder",
    nameEn: "Salem Black mutton shoulder",
    nameTa: "ஆட்டு முன்னங்கால்",
    species: "GOAT",
    pricingBasis: "NET",
    farmCode: "MECHERI",
    pricePerKgPaise: 96_000,
    minGrossG: 500,
    maxGrossG: 2500,
    stepG: 250,
    shortDescription: "Foreleg and shoulder — more connective tissue than the leg, and better for a long kuzhambu.",
    story:
      "Shoulder works harder than leg on a grazing animal, so it carries more collagen and rewards " +
      "a longer, wetter cook. In a kari kuzhambu that collagen is the point: it breaks down over " +
      "forty minutes and gives the gravy a body that leg meat never will. Minced twice it is also " +
      "the correct grade for kola urundai, where the fat and connective tissue hold the ball " +
      "together on the skewer.",
    sortOrder: 4,
  },

  // ---------------------------------------------------------------- offal (NET)
  // OQ-9 resolved: liver and offal are products, not a cut style. Selecting them as
  // a style billed carcass rate for a kilo of offal, which is not a thing a butcher
  // would sell. Lamb offal is deliberately absent — Mecheri flocks are smaller and
  // the volume does not support a separate line. Flag if it should be added.
  {
    slug: "salem-black-eeral-boti",
    nameEn: "Salem Black eeral & boti",
    nameTa: "ஆட்டு ஈரல், பொடி",
    species: "GOAT",
    pricingBasis: "NET",
    farmCode: "MECHERI",
    pricePerKgPaise: 42_000,
    minGrossG: 250,
    maxGrossG: 1500,
    stepG: 250,
    shortDescription: "Liver, kidney and tripe from the same animals, cleaned and portioned.",
    story:
      "Offal has to be same-day or it is not worth eating, which is why it is sold on its " +
      "own here rather than bundled into a curry share. Liver, kidney and tripe come off the " +
      "same Salem Black animals, are cleaned at the Mecheri floor within the hour and travel " +
      "in the same cold chain as everything else. Liver dominates the mix by weight. Cook it " +
      "the day it arrives — a pepper fry, or eeral thokku — and do not freeze it.",
    sortOrder: 5,
  },
  {
    slug: "naattukozhi-eeral",
    nameEn: "Naattukozhi eeral — country chicken liver",
    nameTa: "நாட்டுக்கோழி ஈரல்",
    species: "COUNTRY_CHICKEN",
    pricingBasis: "NET",
    farmCode: "KANNIVADI",
    pricePerKgPaise: 31_000,
    minGrossG: 250,
    maxGrossG: 1000,
    stepG: 250,
    shortDescription: "Liver and gizzard from the Kannivadi flock, sold dressed by weight.",
    story:
      "A country bird's liver is darker and denser than a broiler's, and its gizzard is worth " +
      "keeping rather than discarding — the muscle is worked, and it holds up to a long fry " +
      "where a broiler gizzard turns to rubber. Sold on dressed weight because it arrives " +
      "already cleaned. Enough for two people is about 250 g.",
    sortOrder: 6,
  },

  // ---------------------------------------------------------------- lamb (NET)
  {
    slug: "mecheri-lamb-curry-share",
    nameEn: "Mecheri lamb — curry share",
    nameTa: "செம்மறி ஆட்டுக்கறி",
    species: "LAMB",
    pricingBasis: "NET",
    farmCode: "MECHERI",
    pricePerKgPaise: 102_000,
    minGrossG: 500,
    maxGrossG: 3000,
    stepG: 250,
    shortDescription: "Dressed share of a Mecheri sheep — milder than goat, with fat that renders clean.",
    story:
      "Mecheri is a hair sheep, not a wool sheep: light brown, no fleece, reared in Salem district " +
      "for meat alone. The breed is leaner than most sheep and the flavour sits closer to goat than " +
      "to imported lamb, which is why it works in a Tamil kuzhambu where New Zealand lamb tends to " +
      "dominate. Animals go at eight to twelve months off riverbank grazing with no concentrate " +
      "finishing, so what fat there is renders clean instead of coating the pan.",
    sortOrder: 7,
  },
  {
    slug: "mecheri-lamb-chops",
    nameEn: "Mecheri lamb chops",
    nameTa: "செம்மறி ஆட்டு விலா",
    species: "LAMB",
    pricingBasis: "NET",
    farmCode: "MECHERI",
    pricePerKgPaise: 118_000,
    minGrossG: 500,
    maxGrossG: 2000,
    stepG: 250,
    shortDescription: "Rib chops cut across the rack, French-trimmed on request under the lean option.",
    story:
      "Cut across the rack so each chop keeps its rib. Ordered lean, the fat cap comes off and the " +
      "bone is scraped back; ordered rich, the cap stays on, which is the better choice if these are " +
      "going over coals rather than into a pan. Mecheri chops are smaller than what you may be used " +
      "to from a supermarket rack — the breed is compact — so plan on more pieces per person.",
    sortOrder: 8,
  },

  // ------------------------------------------------- country chicken (GROSS)
  {
    slug: "naattukozhi-country-hen",
    nameEn: "Naattukozhi — country hen",
    nameTa: "நாட்டுக்கோழி",
    species: "COUNTRY_CHICKEN",
    pricingBasis: "GROSS",
    farmCode: "KANNIVADI",
    pricePerKgPaise: 47_000,
    minGrossG: 800,
    maxGrossG: 2500,
    stepG: 100,
    shortDescription: "Free-ranged hen, six to eight months. Sold on uncleaned weight, the way the market does.",
    story:
      "A naattukozhi takes six to eight months to reach table weight against a broiler's six weeks, " +
      "and every one of those months is in the texture — the meat stays in strands under a long " +
      "cook instead of falling apart. These range through groundnut stubble on the Kannivadi " +
      "plateau and are penned only at dusk. Priced on uncleaned weight, which is how live-weight " +
      "poultry is sold across Tamil Nadu; the dressed weight you actually receive is shown beside " +
      "it before you order, and it is meaningfully lower.",
    sortOrder: 9,
  },
  {
    slug: "naattukozhi-cockerel",
    nameEn: "Sevalkozhi — country cockerel",
    nameTa: "சேவல் கோழி",
    species: "COUNTRY_CHICKEN",
    pricingBasis: "GROSS",
    farmCode: "KANNIVADI",
    pricePerKgPaise: 49_500,
    minGrossG: 1000,
    maxGrossG: 2800,
    stepG: 100,
    shortDescription: "Young cockerel — firmer and darker than the hen, and the traditional choice for pepper chukka.",
    story:
      "Cockerels carry more muscle and less fat than hens of the same age, and the meat is darker " +
      "and firmer for it. That firmness is why a milagu chukka is usually built on seval rather " +
      "than on a hen: the pieces take a hard dry sear without disintegrating. It also means it " +
      "needs either a long cook or a good marinade, and is a poor choice for anything quick.",
    sortOrder: 10,
  },
  {
    slug: "naattukozhi-soup-hen",
    nameEn: "Naattukozhi — mature soup hen",
    nameTa: "முதிர்ந்த நாட்டுக்கோழி",
    species: "COUNTRY_CHICKEN",
    pricingBasis: "GROSS",
    farmCode: "KANNIVADI",
    pricePerKgPaise: 52_000,
    minGrossG: 1200,
    maxGrossG: 3000,
    stepG: 100,
    shortDescription: "Ex-layer hen, fourteen months and up. Too tough to roast, which is exactly the point.",
    story:
      "A hen past her laying life is the wrong bird for almost everything and the right bird for " +
      "one thing. Fourteen months of foraging builds connective tissue and marrow that a young bird " +
      "does not have, and both dissolve into a soup or rasam in a way no broiler carcass will. It " +
      "costs more than the young hen because there are fewer of them and they are held longer. Do " +
      "not try to fry it.",
    sortOrder: 11,
  },

  // ---------------------------------------------------------------- broiler (GROSS)
  {
    slug: "namakkal-broiler-whole",
    nameEn: "Namakkal broiler — whole bird",
    nameTa: "பிராய்லர் கோழி",
    species: "BROILER",
    pricingBasis: "GROSS",
    farmCode: "PARAMATHI",
    pricePerKgPaise: 23_000,
    minGrossG: 800,
    maxGrossG: 2000,
    stepG: 100,
    shortDescription: "Thirty-eight to forty-two days, no antibiotic growth promoters. Sold on uncleaned weight.",
    story:
      "This is a broiler and we are not going to describe it as anything else. It reaches weight in " +
      "about forty days on a maize and soya ration milled at the farm, in open-sided deep-litter " +
      "sheds in the Namakkal belt. What we can tell you is what went into it: no antibiotic growth " +
      "promoter at any stage, no fish meal, and a residue test on every batch with the certificate " +
      "number on the passport. It is mild, it cooks fast, and it is the right bird for a weeknight.",
    sortOrder: 12,
  },
  {
    slug: "namakkal-broiler-tender",
    nameEn: "Namakkal broiler — tender grade",
    nameTa: "இளம் பிராய்லர் கோழி",
    species: "BROILER",
    pricingBasis: "GROSS",
    farmCode: "PARAMATHI",
    pricePerKgPaise: 24_500,
    minGrossG: 600,
    maxGrossG: 1400,
    stepG: 100,
    shortDescription: "Smaller birds pulled early at around thirty-two days, for grills and quick fries.",
    story:
      "Pulled at about thirty-two days instead of forty, so the birds are smaller and the meat is " +
      "softer and finer-grained. Worth the premium if the pieces are going onto a grill or into a " +
      "quick fry where a larger bird would need longer than the marinade can hold. Not worth it for " +
      "a kuzhambu, where the extra tenderness cooks straight past what you wanted.",
    sortOrder: 13,
  },

  // ---------------------------------------------------------------- eggs (COUNT)
  {
    slug: "naattu-kozhi-mutta",
    nameEn: "Naattu kozhi mutta — country eggs",
    nameTa: "நாட்டுக்கோழி முட்டை",
    species: "EGG",
    pricingBasis: "COUNT",
    farmCode: "KANNIVADI",
    pricePerUnitPaise: 1_800,
    unitLabel: "egg",
    minUnits: 6,
    maxUnits: 60,
    shortDescription: "Small, thick-shelled, deep-orange yolk. From the same foraging flock at Kannivadi.",
    story:
      "Country eggs are smaller than farm eggs and priced per egg rather than per kilo, so compare " +
      "them by the egg and not by the tray. The shell is noticeably harder and the yolk sits deep " +
      "orange and stands up in the pan, which comes from what the hen finds while foraging rather " +
      "than from anything added to feed. Collected daily and never held more than three days " +
      "before dispatch.",
    sortOrder: 14,
  },
  {
    slug: "pannai-brown-mutta",
    nameEn: "Brown shell farm eggs",
    nameTa: "பண்ணை முட்டை",
    species: "EGG",
    pricingBasis: "COUNT",
    farmCode: "PARAMATHI",
    pricePerUnitPaise: 900,
    unitLabel: "egg",
    minUnits: 6,
    maxUnits: 90,
    shortDescription: "Standard brown-shell layer eggs from Namakkal, graded and candled.",
    story:
      "The everyday egg, from layer flocks in the Namakkal belt on a maize and soya ration. Graded " +
      "for size and candled for cracks before packing. Half the price of a country egg and about " +
      "forty per cent heavier, so for anything where the egg is an ingredient rather than the dish " +
      "this is the sensible one to buy.",
    sortOrder: 15,
  },
  {
    slug: "kaadai-mutta",
    nameEn: "Kaadai mutta — quail eggs",
    nameTa: "காடை முட்டை",
    species: "EGG",
    pricingBasis: "COUNT",
    farmCode: "PARAMATHI",
    pricePerUnitPaise: 600,
    unitLabel: "egg",
    minUnits: 12,
    maxUnits: 120,
    shortDescription: "Speckled quail eggs, sold by the dozen upward. Boil for two minutes, not five.",
    story:
      "Quail eggs run about a fifth the weight of a hen's egg with a far higher yolk-to-white ratio, " +
      "which is why a quail egg masala tastes richer than the same weight of hen egg would. They " +
      "cook fast — two minutes in boiling water, not five — and the shell peels more easily " +
      "straight out of cold water. Sold by the dozen upward because fewer than that is not worth " +
      "the packing.",
    sortOrder: 16,
  },
];
