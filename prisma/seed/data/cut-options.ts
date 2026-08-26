/**
 * CLAUDE.md §3.3, verbatim. This is the single definition of the reference set;
 * prisma/sample-check.ts imports it rather than keeping a second copy.
 *
 * Two things are deliberately not invented here:
 *   - EERAL_BOTI keeps the Tamil the spec gives, "ஈரல், பொடி", pending OQ-10. My
 *     reading is that it should be "ஈரல், பொட்டி" — podi is powder — but the spec
 *     fixes these terms and forbids transliterating, so it stands until you say.
 *   - FAT_TRIM and BONE_RATIO carry labelTa: null. The spec gives Tamil for the
 *     culinary styles only, and a guessed label is worse than none (OQ-15).
 */

export type CutGroupCode = "CULINARY_STYLE" | "FAT_TRIM" | "BONE_RATIO";
export type SpeciesCode = "GOAT" | "LAMB" | "COUNTRY_CHICKEN" | "BROILER" | "EGG";

export type CutOptionSeed = {
  code: string;
  group: CutGroupCode;
  labelEn: string;
  labelTa: string | null;
  notes: string | null;
  yieldFactorBps: number;
  addOnPerKgPaise: number;
  compatibleSpecies: SpeciesCode[];
  isDefault: boolean;
  sortOrder: number;
};

// EERAL_BOTI and NENJU_ELUMBU are mutton and country-chicken only; broiler has no
// EXTRA_MARROW (CLAUDE.md §3.3).
const MUTTON_AND_NAATU: SpeciesCode[] = ["GOAT", "LAMB", "COUNTRY_CHICKEN"];
const ALL_MEAT: SpeciesCode[] = ["GOAT", "LAMB", "COUNTRY_CHICKEN", "BROILER"];

export const CUT_OPTIONS: readonly CutOptionSeed[] = [
  {
    code: "BIRYANI",
    group: "CULINARY_STYLE",
    labelEn: "Biryani cut",
    labelTa: "பிரியாணி வெட்டு",
    notes: "Large bone-in shoulder and leg pieces, roughly 60-70 g each",
    yieldFactorBps: 7800,
    addOnPerKgPaise: 0,
    compatibleSpecies: ALL_MEAT,
    isDefault: false,
    sortOrder: 1,
  },
  {
    code: "CHUKKA",
    group: "CULINARY_STYLE",
    labelEn: "Chukka cut",
    labelTa: "சுக்கா வெட்டு",
    notes: "Small boneless bits for dry roast",
    yieldFactorBps: 5200,
    addOnPerKgPaise: 0,
    compatibleSpecies: ALL_MEAT,
    isDefault: false,
    sortOrder: 2,
  },
  {
    code: "KUZHAMBU",
    group: "CULINARY_STYLE",
    labelEn: "Kari kuzhambu cut",
    labelTa: "கறி குழம்பு வெட்டு",
    notes: "Balanced bone-in with marrow",
    yieldFactorBps: 8200,
    addOnPerKgPaise: 0,
    compatibleSpecies: ALL_MEAT,
    isDefault: true,
    sortOrder: 3,
  },
  {
    code: "NENJU_ELUMBU",
    group: "CULINARY_STYLE",
    labelEn: "Nenju elumbu",
    labelTa: "நெஞ்சு எலும்பு",
    notes: "Rib and breast bones for soup",
    yieldFactorBps: 6800,
    addOnPerKgPaise: 0,
    compatibleSpecies: MUTTON_AND_NAATU,
    isDefault: false,
    sortOrder: 4,
  },
  {
    code: "KEEMA",
    group: "CULINARY_STYLE",
    labelEn: "Keema / kola grade mince",
    labelTa: "கீமா",
    notes: "Twice-minced, for kola urundai",
    yieldFactorBps: 6000,
    addOnPerKgPaise: 0,
    compatibleSpecies: ALL_MEAT,
    isDefault: false,
    sortOrder: 5,
  },
  {
    code: "EERAL_BOTI",
    group: "CULINARY_STYLE",
    labelEn: "Eeral & boti",
    labelTa: "ஈரல், பொடி",
    notes: "Liver and offal, sold separately",
    yieldFactorBps: 10000,
    addOnPerKgPaise: 0,
    compatibleSpecies: MUTTON_AND_NAATU,
    isDefault: false,
    sortOrder: 6,
  },

  {
    code: "LEAN",
    group: "FAT_TRIM",
    labelEn: "Lean",
    labelTa: null,
    notes: "Fat trimmed close",
    yieldFactorBps: 9400,
    addOnPerKgPaise: 0,
    compatibleSpecies: ALL_MEAT,
    isDefault: false,
    sortOrder: 1,
  },
  {
    code: "BALANCED",
    group: "FAT_TRIM",
    labelEn: "Balanced",
    labelTa: null,
    notes: null,
    yieldFactorBps: 10000,
    addOnPerKgPaise: 0,
    compatibleSpecies: ALL_MEAT,
    isDefault: true,
    sortOrder: 2,
  },
  {
    code: "RICH",
    group: "FAT_TRIM",
    labelEn: "Rich",
    labelTa: null,
    notes: "Keeps the fat cap",
    yieldFactorBps: 10000,
    addOnPerKgPaise: 0,
    compatibleSpecies: ALL_MEAT,
    isDefault: false,
    sortOrder: 3,
  },

  {
    code: "STANDARD",
    group: "BONE_RATIO",
    labelEn: "Standard",
    labelTa: null,
    notes: null,
    yieldFactorBps: 10000,
    addOnPerKgPaise: 0,
    compatibleSpecies: ALL_MEAT,
    isDefault: true,
    sortOrder: 1,
  },
  {
    code: "EXTRA_MARROW",
    group: "BONE_RATIO",
    labelEn: "Extra marrow",
    labelTa: null,
    notes: "Marrow bones kept in and cracked",
    yieldFactorBps: 10000,
    addOnPerKgPaise: 4000,
    compatibleSpecies: MUTTON_AND_NAATU,
    isDefault: false,
    sortOrder: 2,
  },
  {
    code: "BONELESS",
    group: "BONE_RATIO",
    labelEn: "Boneless",
    labelTa: null,
    notes: "Deboned by hand",
    yieldFactorBps: 6500,
    addOnPerKgPaise: 12000,
    compatibleSpecies: ALL_MEAT,
    isDefault: false,
    sortOrder: 3,
  },
];

export const CUT_OPTIONS_BY_CODE = new Map(CUT_OPTIONS.map((c) => [c.code, c]));
