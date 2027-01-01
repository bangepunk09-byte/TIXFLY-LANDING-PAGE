const WALLET_PREFIX = 'tixfly_wallet_bal_';
const WALLET_EVENT = 'tixfly-wallet-change';
const DEFAULT_BALANCE = 150000;

export function getWalletBalance(uid: string): number {
  if (!uid) return DEFAULT_BALANCE;
  try {
    const raw = window.localStorage.getItem(`${WALLET_PREFIX}${uid}`);
    if (raw === null) return DEFAULT_BALANCE;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : DEFAULT_BALANCE;
  } catch {
    return DEFAULT_BALANCE;
  }
}

export function setWalletBalance(uid: string, nextAmount: number): number {
  const safe = Math.max(0, Math.round(nextAmount));
  if (!uid) return safe;
  try {
    window.localStorage.setItem(`${WALLET_PREFIX}${uid}`, String(safe));
  } catch {
    // Ignore storage limits
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WALLET_EVENT, { detail: { uid, balance: safe } }));
  }
  return safe;
}

export function adjustWalletBalance(uid: string, delta: number): number {
  return setWalletBalance(uid, getWalletBalance(uid) + delta);
}

export function subscribeWalletBalance(
  uid: string,
  onChange: (balance: number) => void,
): () => void {
  if (!uid) return () => {};
  const handler = (ev: Event) => {
    const ce = ev as CustomEvent<{ uid?: string; balance?: number }>;
    if (!ce.detail || ce.detail.uid === uid) {
      onChange(getWalletBalance(uid));
    }
  };
  const storageHandler = (ev: StorageEvent) => {
    if (ev.key === `${WALLET_PREFIX}${uid}`) {
      onChange(getWalletBalance(uid));
    }
  };
  window.addEventListener(WALLET_EVENT, handler);
  window.addEventListener('storage', storageHandler);
  return () => {
    window.removeEventListener(WALLET_EVENT, handler);
    window.removeEventListener('storage', storageHandler);
  };
}
