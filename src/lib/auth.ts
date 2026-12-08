import { AuthUser, LanguageCode, UserRole } from '../types';

export const SIMULATED_OTP = '123456';
export const OTP_RESEND_SECONDS = 30;
export const OTP_MAX_ATTEMPTS = 3;

const ACCOUNTS_KEY = 'fasalsetu_real_accounts_v1';
const SESSION_KEY = 'fasalsetu_real_session_v1';
const SALT_PREFIX = 'fs_local_v1_salt_9281:';

export interface SeededOfficer {
  officerId: string;
  name: string;
  hub: string;
  district: string;
  state: string;
  mobile: string;
}

export const SEEDED_OFFICERS: SeededOfficer[] = [
  {
    officerId: 'OFF-MH-101',
    name: 'Suresh Kulkarni',
    hub: 'Lasalgaon APMC Procurement Gate 2',
    district: 'Nashik',
    state: 'Maharashtra',
    mobile: '98220 44101',
  },
  {
    officerId: 'OFF-KA-204',
    name: 'Lakshmi Narayana',
    hub: 'Kolar Cold Dock Centre',
    district: 'Kolar',
    state: 'Karnataka',
    mobile: '98450 31204',
  },
  {
    officerId: 'OFF-UP-309',
    name: 'Rajeev Tiwari',
    hub: 'Agra Sadar Procurement Yard',
    district: 'Agra',
    state: 'Uttar Pradesh',
    mobile: '94122 88309',
  },
];

// Official Verhoeff tables for 12-digit Aadhaar checksum validation
const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

export function stripNonDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 12);
}

export function formatAadhaarDisplay(digits: string, masked: boolean): string {
  const clean = stripNonDigits(digits);
  if (!clean) return '';
  const groups = clean.match(/.{1,4}/g) || [];
  if (!masked) return groups.join(' ');
  return groups
    .map((grp, idx) => {
      if (idx < 2 && clean.length > 4) {
        return 'X'.repeat(grp.length);
      }
      return grp;
    })
    .join(' ');
}

export function validateAadhaarVerhoeff(rawInput: string): { valid: boolean; reason?: string } {
  const digits = stripNonDigits(rawInput);
  if (digits.length !== 12) {
    return { valid: false, reason: 'Enter all 12 Aadhaar digits.' };
  }
  if (/^(\d)\1{11}$/.test(digits) || digits[0] === '0' || digits[0] === '1') {
    return { valid: false, reason: 'Aadhaar cannot start with 0 or 1 or repeat one digit.' };
  }
  let c = 0;
  const reversed = digits.split('').reverse().map(Number);
  for (let i = 0; i < reversed.length; i++) {
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][reversed[i]]];
  }
  if (c !== 0) {
    return { valid: false, reason: 'Aadhaar checksum is invalid. Please check the digits.' };
  }
  return { valid: true };
}

export async function hashAadhaar(digits: string): Promise<{ hash: string; last4: string }> {
  const clean = stripNonDigits(digits);
  const last4 = clean.slice(-4);
  const input = `${SALT_PREFIX}${clean}`;

  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const encoded = new TextEncoder().encode(input);
      const digest = await window.crypto.subtle.digest('SHA-256', encoded);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return { hash: hex, last4 };
    } catch {
      // Fallback below if SubtleCrypto rejects in restricted context
    }
  }

  // Deterministic fallback if SubtleCrypto is unavailable
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return { hash: `fnv_${(h >>> 0).toString(16)}`, last4 };
}

export function findSeededOfficer(officerId: string): SeededOfficer | null {
  const normalized = officerId.trim().toUpperCase();
  return SEEDED_OFFICERS.find((o) => o.officerId.toUpperCase() === normalized) || null;
}

function readAccounts(): AuthUser[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AuthUser[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(list: AuthUser[]) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function findAccountByAadhaarHash(role: UserRole, aadhaarHash: string): AuthUser | null {
  const list = readAccounts();
  return list.find((u) => u.role === role && u.aadhaarHash === aadhaarHash) || null;
}

export function saveNewAccount(user: AuthUser) {
  const list = readAccounts();
  const filtered = list.filter((u) => !(u.role === user.role && u.aadhaarHash === user.aadhaarHash));
  writeAccounts([user, ...filtered]);
}

export function saveSessionUser(user: AuthUser | null) {
  try {
    if (!user || user.isDemo) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } catch {
    // ignore
  }
}

export function loadSessionUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (parsed.isDemo) return null;
    if (parsed.role !== 'farmer' && parsed.role !== 'officer') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function createDemoUser(role: UserRole, lang: LanguageCode): AuthUser {
  if (role === 'officer') {
    return {
      id: 'demo-officer-101',
      role: 'officer',
      name: 'Suresh Kulkarni',
      officerId: 'OFF-MH-101',
      district: 'Nashik',
      state: 'Maharashtra',
      language: lang,
      isDemo: true,
    };
  }
  return {
    id: 'demo-farmer-301',
    role: 'farmer',
    name: 'Ramesh Shinde',
    mobile: '94221 78340',
    village: 'Niphad',
    district: 'Nashik',
    state: 'Maharashtra',
    aadhaarLast4: '2347',
    language: lang,
    isDemo: true,
  };
}
