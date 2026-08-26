/**
 * Human-readable, non-sequential-looking order numbers: AFB-7K3M-2291.
 *
 * The alphabet drops I, L, O, U and the digits 0/1 from the letter block, because
 * these get read aloud down a phone line to a delivery rider.
 */
import { randomInt } from "node:crypto";

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";

export function generateOrderNumber(random: (max: number) => number = randomInt): string {
  let block = "";
  for (let i = 0; i < 4; i += 1) {
    block += ALPHABET[random(ALPHABET.length)] ?? "X";
  }
  const digits = String(random(10_000)).padStart(4, "0");
  return `AFB-${block}-${digits}`;
}

const ORDER_NUMBER_PATTERN = /^AFB-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{4}-\d{4}$/;

export function isOrderNumber(value: string): boolean {
  return ORDER_NUMBER_PATTERN.test(value.toUpperCase());
}
