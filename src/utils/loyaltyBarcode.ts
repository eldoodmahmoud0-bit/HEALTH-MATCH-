import type { FamilyProfile } from '../types/healthMatch';

export function computeLoyaltyBarcode(profile: FamilyProfile): {
  ean13: string;
  loyaltyId: string;
} {
  let hash = 0;
  const seed = `loyalty:${profile.id}:${profile.name}`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 33 + seed.charCodeAt(i)) % 100000;
  }

  // In-store / Loyalty EAN-13 prefix 209 + 50 + 5-digit member hash + 2-digit version '10' = 12 digits
  const body12 = `20950${String(hash).padStart(5, '0')}10`;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(body12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  const ean13 = `${body12}${check}`;
  const loyaltyId = `HM-PTS-${String(hash).padStart(5, '0')}`;
  return { ean13, loyaltyId };
}

export function findLoyaltyProfileByCode(
  code: string,
  profiles: FamilyProfile[]
): { profile?: FamilyProfile; loyaltyId: string; ean13: string } | null {
  const trimmed = code.trim().toUpperCase();
  const numeric = trimmed.replace(/\D/g, '');

  for (const prof of profiles) {
    const info = computeLoyaltyBarcode(prof);
    if (info.ean13 === numeric || info.loyaltyId === trimmed) {
      return { profile: prof, loyaltyId: info.loyaltyId, ean13: info.ean13 };
    }
  }

  if (numeric.length === 13 && numeric.startsWith('20950')) {
    const memberHash = numeric.slice(5, 10);
    return {
      loyaltyId: `HM-PTS-${memberHash}`,
      ean13: numeric,
    };
  }

  return null;
}
