import { TabId, UserRole } from '../types';

export function canEditPrice(role: UserRole): boolean {
  return role === 'officer';
}

export function getAllowedTabs(role: UserRole): TabId[] {
  if (role === 'officer') {
    return ['queue', 'quality', 'prices', 'track'];
  }
  return ['home', 'quality', 'prices', 'sell', 'queue', 'track'];
}

export function getDefaultTab(role: UserRole): TabId {
  if (role === 'officer') return 'queue';
  return 'home';
}

export function guardTabForRole(
  role: UserRole,
  requestedTab: TabId
): { tab: TabId; redirected: boolean } {
  const allowed = getAllowedTabs(role);
  if (allowed.includes(requestedTab)) {
    return { tab: requestedTab, redirected: false };
  }
  return { tab: getDefaultTab(role), redirected: true };
}

export interface PriceValidationResult {
  valid: boolean;
  error?: string;
  warning?: string;
}

export function validateSensiblePrice(
  newPrice: number,
  baselineMarketPrice: number,
  currentPrice: number
): PriceValidationResult {
  if (!Number.isFinite(newPrice) || newPrice <= 0) {
    return { valid: false, error: 'Enter a valid price above ₹0/kg.' };
  }
  const minBound = Math.max(2, Math.round(baselineMarketPrice * 0.4 * 100) / 100);
  const maxBound = Math.round(baselineMarketPrice * 2.2 * 100) / 100;

  if (newPrice < minBound || newPrice > maxBound) {
    return {
      valid: false,
      error: `Price ₹${newPrice.toFixed(2)}/kg is outside the sensible mandi range (₹${minBound} to ₹${maxBound}/kg).`,
    };
  }

  const pctDiff = Math.abs((newPrice - currentPrice) / Math.max(1, currentPrice)) * 100;
  if (pctDiff >= 20) {
    return {
      valid: true,
      warning: `This is a ${Math.round(pctDiff)}% change from the current ₹${currentPrice.toFixed(2)}/kg rate.`,
    };
  }

  return { valid: true };
}
