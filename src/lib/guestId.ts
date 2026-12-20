const GUEST_UID_KEY = 'yadgar_customer_uid';
const MY_ORDERS_KEY = 'yadgar_my_order_ids';
const PROFILE_NAME_KEY = 'yadgar_customer_name';
const PROFILE_PHONE_KEY = 'yadgar_customer_phone';

export function getOrCreateGuestUid(): string {
  try {
    const existing = window.localStorage.getItem(GUEST_UID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,128}$/.test(existing)) {
      return existing;
    }
    const ts = Date.now().toString(36);
    const rand = Math.random().toString(36).slice(2, 12);
    const next = `cust_${ts}_${rand}`.slice(0, 64);
    window.localStorage.setItem(GUEST_UID_KEY, next);
    return next;
  } catch {
    return `cust_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function getSavedOrderIds(): string[] {
  try {
    const raw = window.localStorage.getItem(MY_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id)).slice(0, 15);
  } catch {
    return [];
  }
}

export function savePlacedOrderId(orderId: string): string[] {
  const prev = getSavedOrderIds();
  const next = [orderId, ...prev.filter((id) => id !== orderId)].slice(0, 15);
  try {
    window.localStorage.setItem(MY_ORDERS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function getSavedCustomerProfile(): { name: string; phone: string } {
  try {
    return {
      name: window.localStorage.getItem(PROFILE_NAME_KEY) || '',
      phone: window.localStorage.getItem(PROFILE_PHONE_KEY) || '',
    };
  } catch {
    return { name: '', phone: '' };
  }
}

export function saveCustomerProfile(name: string, phone: string): void {
  try {
    window.localStorage.setItem(PROFILE_NAME_KEY, name);
    window.localStorage.setItem(PROFILE_PHONE_KEY, phone);
  } catch {
    // Ignore storage quota errors
  }
}
