import type { AllergyKey, FamilyProfile } from '../types/healthMatch';

const ALLERGY_ORDER: AllergyKey[] = [
  'lactose',
  'gluten',
  'nuts',
  'seafood',
  'soy',
  'eggs',
  'skin_allergies',
];

const L_CODES = [
  '0001101', '0011001', '0010011', '0111101', '0100011',
  '0110001', '0101111', '0111011', '0110111', '0001011',
];

const G_CODES = [
  '0100111', '0110011', '0011011', '0100001', '0011101',
  '0111001', '0000101', '0010001', '0001001', '0010111',
];

const R_CODES = [
  '1110010', '1100110', '1101100', '1000010', '1011100',
  '1001110', '1010000', '1000100', '1001000', '1110100',
];

const FIRST_DIGIT_PARITY = [
  'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
  'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL',
];

export function computeEmergencyBarcode(profile: FamilyProfile): {
  ean13: string;
  medicalId: string;
} {
  let mask = 0;
  ALLERGY_ORDER.forEach((key, idx) => {
    if (profile.allergies.includes(key)) {
      mask |= 1 << idx;
    }
  });

  // Deterministic 4-digit profile signature from profile id + name
  let hash = 0;
  const seed = `${profile.id}:${profile.name}`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 10000;
  }

  // Egyptian prefix 622 + 99 (Emergency Medical) + 4-digit profile hash + 3-digit allergy mask (000-127) = 12 digits
  const body12 = `62299${String(hash).padStart(4, '0')}${String(mask).padStart(3, '0')}`;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(body12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  const ean13 = `${body12}${check}`;
  const medicalId = `HM-EMG-${String(hash).padStart(4, '0')}-${String(mask).padStart(3, '0')}`;
  return { ean13, medicalId };
}

export function encodeEan13Modules(ean13: string): string {
  const digits = ean13.replace(/\D/g, '').padStart(13, '0').slice(0, 13);
  const first = Number(digits[0]);
  const parity = FIRST_DIGIT_PARITY[first] || FIRST_DIGIT_PARITY[0];

  let bits = '101'; // Left guard
  for (let i = 1; i <= 6; i++) {
    const d = Number(digits[i]);
    bits += parity[i - 1] === 'G' ? G_CODES[d] : L_CODES[d];
  }
  bits += '01010'; // Center guard
  for (let i = 7; i <= 12; i++) {
    const d = Number(digits[i]);
    bits += R_CODES[d];
  }
  bits += '101'; // Right guard
  return bits;
}

export function decodeAllergiesFromMask(mask: number): AllergyKey[] {
  return ALLERGY_ORDER.filter((_, idx) => (mask & (1 << idx)) !== 0);
}

export function findEmergencyProfileByCode(
  code: string,
  profiles: FamilyProfile[]
): { profile?: FamilyProfile; allergies: AllergyKey[]; ean13: string } | null {
  const trimmed = code.trim().toUpperCase();
  const numeric = trimmed.replace(/\D/g, '');

  // Check exact match with any profile first
  for (const prof of profiles) {
    const info = computeEmergencyBarcode(prof);
    if (info.ean13 === numeric || info.medicalId === trimmed) {
      return { profile: prof, allergies: prof.allergies, ean13: info.ean13 };
    }
  }

  // Fallback: decode directly if it follows 62299 + 4 digits + 3-digit mask + check
  if (numeric.length === 13 && numeric.startsWith('62299')) {
    const mask = Number(numeric.slice(9, 12));
    if (!Number.isNaN(mask) && mask >= 0 && mask <= 127) {
      return {
        allergies: decodeAllergiesFromMask(mask),
        ean13: numeric,
      };
    }
  }

  return null;
}
