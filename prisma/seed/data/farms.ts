/**
 * Three real Tamil Nadu livestock places, and the breeds actually reared in them:
 * the Kannivadi plateau in Dindigul for naattukozhi, Mecheri in Salem district for
 * Salem Black goat and Mecheri sheep — both registered indigenous breeds that take
 * their names from the region — and the Namakkal poultry belt.
 *
 * The farm operations are fictional. The geography, breeds and feeding practices are
 * not, because the batch passport is the product and invented provenance would make
 * it a prop.
 */

export type FarmSeed = {
  code: string;
  name: string;
  village: string;
  district: string;
  establishedYear: number;
  practices: string[];
  story: string;
};

export const FARMS: readonly FarmSeed[] = [
  {
    code: "KANNIVADI",
    name: "Kannivadi Naattukozhi Collective",
    village: "Kannivadi",
    district: "Dindigul",
    establishedYear: 2016,
    practices: [
      "Free-range foraging on groundnut and millet stubble",
      "No antibiotic growth promoters at any stage",
      "Native grain finishing — kambu and cholam",
      "Penned at dusk against raptors, open from first light",
    ],
    story:
      "Eleven smallholder households on the Kannivadi plateau, in the foothills below the " +
      "Palanis, rear naattukozhi between their groundnut and millet plots. Birds range " +
      "through the stubble from first light and are penned at dusk, which is the only " +
      "confinement they see. Nothing is medicated to make it grow faster; a bird that falls " +
      "sick is treated and taken out of the batch. Flocks reach table weight at six to eight " +
      "months, which is roughly five times as long as a broiler takes and is the reason the " +
      "meat holds together in a kuzhambu instead of shredding.",
  },
  {
    code: "MECHERI",
    name: "Mecheri Kaalnadai Farm",
    village: "Mecheri",
    district: "Salem",
    establishedYear: 2011,
    practices: [
      "Rotational grazing on Cauvery bank commons",
      "No stall-fed concentrate finishing",
      "Herbal deworming — neem, turmeric, vasambu",
      "Kids weaned at four months, never earlier",
    ],
    story:
      "Mecheri sits on the Cauvery below the Mettur dam, and gives its name to the Mecheri " +
      "sheep — a lean, light-brown, hair-type breed reared for meat rather than wool. The " +
      "same tract carries Salem Black goat, the other registered breed of the district, " +
      "recognisable by its jet coat and short erect ears. Both graze the riverbank commons " +
      "on a rotation the shepherds work out between themselves each season, and neither is " +
      "finished on concentrate, so the fat sits where it should and the meat carries the " +
      "grass. Salem Black in particular is prized in kuzhambu for exactly this reason.",
  },
  {
    code: "PARAMATHI",
    name: "Paramathi Velur Poultry",
    village: "Paramathi-Velur",
    district: "Namakkal",
    establishedYear: 2009,
    practices: [
      "Open-sided deep-litter sheds, naturally ventilated",
      "Maize and soya ration milled on site, no fish meal",
      "No antibiotic growth promoters; withdrawal audited per batch",
      "Litter composted back to the maize plots",
    ],
    story:
      "Namakkal district produces more eggs and broiler than anywhere else in India, and " +
      "Paramathi-Velur is in the middle of it. The advantage of buying inside that belt is " +
      "not romance, it is transit: a bird dressed at dawn in Namakkal is in a Chennai " +
      "cold-chain van before the roads fill. The ration is maize and soya milled on the " +
      "premises so its composition is known rather than declared, and no antibiotic growth " +
      "promoter is used at any point in the grow-out. Birds go at thirty-eight to " +
      "forty-two days, which is what a broiler is, stated plainly.",
  },
];
