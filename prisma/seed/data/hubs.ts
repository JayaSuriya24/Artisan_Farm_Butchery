/**
 * UNVERIFIED — see OQ-3.
 *
 * Hub assignment and transit times below are the brief's best guess, not the
 * butchery's real serviceability map. Nothing here should reach production without
 * being checked against actual routes.
 */

export type HubSeed = {
  code: string;
  name: string;
  addressLine: string;
  standardCapacity: number;
  sundayCapacity: number;
};

export const HUBS: readonly HubSeed[] = [
  {
    code: "ADYAR",
    name: "Adyar Hub",
    addressLine: "18, Sardar Patel Road, Adyar, Chennai 600020",
    standardCapacity: 40,
    sundayCapacity: 90,
  },
  {
    code: "ANNA_NAGAR",
    name: "Anna Nagar Hub",
    addressLine: "K-Block, 3rd Avenue, Anna Nagar, Chennai 600040",
    standardCapacity: 40,
    sundayCapacity: 90,
  },
  {
    code: "OMR",
    name: "OMR Hub",
    addressLine: "142, Rajiv Gandhi Salai, Perungudi, Chennai 600096",
    standardCapacity: 40,
    sundayCapacity: 90,
  },
];

export type PincodeSeed = {
  pincode: string;
  areaName: string;
  hubCode: string;
  transitMinutes: number;
  isServiceable: boolean;
  codEnabled: boolean;
};

export const PINCODE_AREAS: readonly PincodeSeed[] = [
  // Adyar Hub — south-central
  { pincode: "600020", areaName: "Adyar", hubCode: "ADYAR", transitMinutes: 14, isServiceable: true, codEnabled: true },
  { pincode: "600090", areaName: "Besant Nagar", hubCode: "ADYAR", transitMinutes: 21, isServiceable: true, codEnabled: true },
  { pincode: "600028", areaName: "R. A. Puram", hubCode: "ADYAR", transitMinutes: 19, isServiceable: true, codEnabled: true },
  { pincode: "600041", areaName: "Thiruvanmiyur", hubCode: "ADYAR", transitMinutes: 23, isServiceable: true, codEnabled: true },
  { pincode: "600004", areaName: "Mylapore", hubCode: "ADYAR", transitMinutes: 26, isServiceable: true, codEnabled: true },

  // Anna Nagar Hub — north-west
  { pincode: "600040", areaName: "Anna Nagar", hubCode: "ANNA_NAGAR", transitMinutes: 12, isServiceable: true, codEnabled: true },
  { pincode: "600102", areaName: "Anna Nagar West", hubCode: "ANNA_NAGAR", transitMinutes: 17, isServiceable: true, codEnabled: true },
  { pincode: "600010", areaName: "Kilpauk", hubCode: "ANNA_NAGAR", transitMinutes: 20, isServiceable: true, codEnabled: true },
  { pincode: "600017", areaName: "T. Nagar", hubCode: "ANNA_NAGAR", transitMinutes: 28, isServiceable: true, codEnabled: true },
  { pincode: "600034", areaName: "Nungambakkam", hubCode: "ANNA_NAGAR", transitMinutes: 24, isServiceable: true, codEnabled: true },

  // OMR Hub — IT corridor and ECR
  { pincode: "600096", areaName: "Perungudi", hubCode: "OMR", transitMinutes: 11, isServiceable: true, codEnabled: true },
  { pincode: "600097", areaName: "Thoraipakkam", hubCode: "OMR", transitMinutes: 15, isServiceable: true, codEnabled: true },
  { pincode: "600119", areaName: "Sholinganallur", hubCode: "OMR", transitMinutes: 22, isServiceable: true, codEnabled: true },
  { pincode: "600130", areaName: "Navalur", hubCode: "OMR", transitMinutes: 31, isServiceable: true, codEnabled: false },
  { pincode: "600115", areaName: "Neelankarai", hubCode: "OMR", transitMinutes: 19, isServiceable: true, codEnabled: true },
  { pincode: "600100", areaName: "Madipakkam", hubCode: "OMR", transitMinutes: 27, isServiceable: true, codEnabled: true },

  // Mapped but not yet live. The pincode gate needs real rows to resolve against for
  // its "we know where you are, we do not deliver there yet" state — otherwise that
  // branch is only ever exercised by a lookup miss.
  { pincode: "600018", areaName: "Teynampet", hubCode: "ANNA_NAGAR", transitMinutes: 30, isServiceable: false, codEnabled: false },
  { pincode: "600042", areaName: "Velachery", hubCode: "OMR", transitMinutes: 26, isServiceable: false, codEnabled: false },
  { pincode: "600088", areaName: "Nanganallur", hubCode: "OMR", transitMinutes: 33, isServiceable: false, codEnabled: false },
  { pincode: "600024", areaName: "Kodambakkam", hubCode: "ANNA_NAGAR", transitMinutes: 29, isServiceable: false, codEnabled: false },
  { pincode: "603103", areaName: "Kelambakkam", hubCode: "OMR", transitMinutes: 44, isServiceable: false, codEnabled: false },
];
