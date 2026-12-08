import { GradeLetter, OfficialPriceOverride, PriceAuditEntry, UserRole } from '../types';
import { canEditPrice, validateSensiblePrice } from './permissions';

const OVERRIDES_KEY = 'fasalsetu_official_prices_v1';
const AUDIT_KEY = 'fasalsetu_price_audit_v1';

export function makePriceKey(cropId: string, marketId: string, grade: GradeLetter): string {
  return `${cropId}::${marketId}::${grade}`;
}

export function loadRealPriceOverrides(): Record<string, OfficialPriceOverride> {
  try {
    const raw = localStorage.getItem(OVERRIDES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, OfficialPriceOverride>) : {};
  } catch {
    return {};
  }
}

export function saveRealPriceOverrides(overrides: Record<string, OfficialPriceOverride>) {
  try {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // ignore
  }
}

export function loadRealAuditLog(): PriceAuditEntry[] {
  try {
    const raw = localStorage.getItem(AUDIT_KEY);
    return raw ? (JSON.parse(raw) as PriceAuditEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveRealAuditLog(entries: PriceAuditEntry[]) {
  try {
    localStorage.setItem(AUDIT_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
}

export function getSeededDemoAuditLog(): PriceAuditEntry[] {
  return [
    {
      id: 'aud-seed-1',
      actorId: 'OFF-MH-101',
      actorName: 'Suresh Kulkarni',
      cropId: 'onion',
      cropName: 'Onion',
      marketId: 'lasalgaon',
      marketName: 'Lasalgaon APMC',
      grade: 'A',
      oldPrice: 28.1,
      newPrice: 28.65,
      effectiveDate: new Date().toISOString().slice(0, 10),
      changedAt: '08:45 AM',
      reason: 'Morning arrivals 9% lower due to overnight mist in Niphad.',
    },
  ];
}

export function getSeededDemoPriceOverrides(): Record<string, OfficialPriceOverride> {
  const today = new Date().toISOString().slice(0, 10);
  return {
    [makePriceKey('onion', 'lasalgaon', 'A')]: {
      cropId: 'onion',
      marketId: 'lasalgaon',
      grade: 'A',
      pricePerKg: 28.65,
      effectiveDate: today,
      updatedAt: '08:45 AM',
      updatedByName: 'Suresh Kulkarni',
      updatedById: 'OFF-MH-101',
      reason: 'Morning arrivals 9% lower due to overnight mist in Niphad.',
    },
  };
}

export interface UpdatePriceInput {
  actorRole: UserRole;
  actorId: string;
  actorName: string;
  cropId: string;
  cropName: string;
  marketId: string;
  marketName: string;
  grade: GradeLetter;
  oldPrice: number;
  newPrice: number;
  baselineMarketPrice: number;
  effectiveDate: string;
  reason: string;
  currentOverrides: Record<string, OfficialPriceOverride>;
  currentAuditLog: PriceAuditEntry[];
}

export function updateOfficialPrice(input: UpdatePriceInput): {
  overrides: Record<string, OfficialPriceOverride>;
  auditLog: PriceAuditEntry[];
  entry: PriceAuditEntry;
} {
  // Server/write-layer enforcement: never rely only on UI button hiding
  if (!canEditPrice(input.actorRole)) {
    throw new Error('Permission denied: only a Procurement Officer can update official prices.');
  }

  const trimmedReason = input.reason.trim();
  if (trimmedReason.length < 4) {
    throw new Error('Please enter a short reason for changing this price.');
  }

  if (!input.effectiveDate) {
    throw new Error('Please select an effective date.');
  }

  const check = validateSensiblePrice(
    input.newPrice,
    input.baselineMarketPrice,
    input.oldPrice
  );
  if (!check.valid) {
    throw new Error(check.error || 'Price is outside sensible mandi limits.');
  }

  const roundedNew = Math.round(input.newPrice * 100) / 100;
  const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const key = makePriceKey(input.cropId, input.marketId, input.grade);

  const overrideRecord: OfficialPriceOverride = {
    cropId: input.cropId,
    marketId: input.marketId,
    grade: input.grade,
    pricePerKg: roundedNew,
    effectiveDate: input.effectiveDate,
    updatedAt: nowTime,
    updatedByName: input.actorName,
    updatedById: input.actorId,
    reason: trimmedReason,
  };

  const auditEntry: PriceAuditEntry = {
    id: `aud-${Date.now()}`,
    actorId: input.actorId,
    actorName: input.actorName,
    cropId: input.cropId,
    cropName: input.cropName,
    marketId: input.marketId,
    marketName: input.marketName,
    grade: input.grade,
    oldPrice: Math.round(input.oldPrice * 100) / 100,
    newPrice: roundedNew,
    effectiveDate: input.effectiveDate,
    changedAt: `${input.effectiveDate} · ${nowTime}`,
    reason: trimmedReason,
  };

  return {
    overrides: {
      ...input.currentOverrides,
      [key]: overrideRecord,
    },
    auditLog: [auditEntry, ...input.currentAuditLog],
    entry: auditEntry,
  };
}

export function getEffectiveMarketGradePrice(
  baseMarketPrice: number,
  gradeFactor: number,
  overrides: Record<string, OfficialPriceOverride>,
  cropId: string,
  marketId: string,
  grade: GradeLetter
): { pricePerKg: number; override: OfficialPriceOverride | null } {
  const key = makePriceKey(cropId, marketId, grade);
  const hit = overrides[key];
  if (hit) {
    return { pricePerKg: hit.pricePerKg, override: hit };
  }
  return {
    pricePerKg: Math.round(baseMarketPrice * gradeFactor * 100) / 100,
    override: null,
  };
}

export function getLatestOfficerUpdateForMarket(
  overrides: Record<string, OfficialPriceOverride>,
  cropId: string,
  marketId: string
): OfficialPriceOverride | null {
  const matches = Object.values(overrides).filter(
    (o) => o.cropId === cropId && o.marketId === marketId
  );
  if (matches.length === 0) return null;
  return matches[matches.length - 1];
}
