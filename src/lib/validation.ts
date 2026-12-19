// Validation constants mirrored verbatim from firebase-blueprint.json
export const MAX_DISPLAY_NAME = 60;
export const MAX_PHONE = 20;
export const MAX_PICKUP_SLOT = 48;
export const MAX_FLAVOUR = 160;
export const MAX_NOTES = 200;
export const MAX_ITEMS_SUMMARY = 500;
export const MAX_ORDER_ITEMS = 20;
export const MAX_TOTAL_ITEMS = 100;
export const MAX_TOTAL_AMOUNT = 50000;
export const MAX_MENU_NAME = 120;
export const MAX_MENU_DESC = 300;
export const MAX_MENU_NOTE = 80;
export const MAX_SHOP_HOURS = 80;
export const MAX_SHOP_ADDRESS = 160;

export const TOKEN_PATTERN = /^YG-[0-9]{3,6}$/;
export const E164_PATTERN = /^\+[1-9][0-9]{7,14}$/;

export function cleanText(value: string, maxLen: number): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function normalizeIndianPhone(raw: string, countryCode = '+91'): string {
  const digits = raw.replace(/\D/g, '');
  const cleanCode = countryCode.startsWith('+') ? countryCode : `+${countryCode.replace(/\D/g, '')}`;
  if (raw.trim().startsWith('+')) {
    return `+${digits}`.slice(0, MAX_PHONE);
  }
  return `${cleanCode}${digits}`.slice(0, MAX_PHONE);
}

export function isValidE164Phone(phone: string): boolean {
  return E164_PATTERN.test(phone);
}

export function generateTokenNumber(): string {
  const n = 1000 + Math.floor(Math.random() * 9000);
  return `YG-${n}`;
}

export function generateDocId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'doc';
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${safePrefix}_${ts}_${rand}`.slice(0, 128);
}

export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}
