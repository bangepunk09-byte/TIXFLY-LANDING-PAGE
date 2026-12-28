import type { OrganizerAccount } from '../types/tixfly';
import { DEFAULT_MICROSITE_URL } from './pricingConfig';

const ORGANIZERS_KEY = 'tixfly_organizers_v1';
const SESSION_KEY = 'tixfly_auth_v1';

const DEMO_ORGANIZER: OrganizerAccount = {
  id: 'org-demo-01',
  authProvider: 'manual',
  clientName: 'Harmoni Live Nusantara',
  email: 'organizer@tixfly.id',
  password: 'password123',
  emailVerified: true,
  picName: 'Dimas Pratama',
  pksData: 'PKS/TF/2026/001',
  picWhatsapp: '081299008811',
  micrositeUrl: DEFAULT_MICROSITE_URL,
  createdAt: '2026-12-01T00:00:00.000Z',
};

export function loadOrganizers(): OrganizerAccount[] {
  try {
    const raw = window.localStorage.getItem(ORGANIZERS_KEY);
    if (!raw) {
      window.localStorage.setItem(ORGANIZERS_KEY, JSON.stringify([DEMO_ORGANIZER]));
      return [DEMO_ORGANIZER];
    }
    const parsed = JSON.parse(raw) as OrganizerAccount[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      window.localStorage.setItem(ORGANIZERS_KEY, JSON.stringify([DEMO_ORGANIZER]));
      return [DEMO_ORGANIZER];
    }
    return parsed;
  } catch {
    return [DEMO_ORGANIZER];
  }
}

function saveOrganizers(list: OrganizerAccount[]): void {
  try {
    window.localStorage.setItem(ORGANIZERS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues
  }
}

export function getCurrentOrganizer(): OrganizerAccount | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const id = JSON.parse(raw) as string;
    return loadOrganizers().find((o) => o.id === id) ?? null;
  } catch {
    return null;
  }
}

export function setCurrentOrganizerSession(organizerId: string): void {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(organizerId));
    window.dispatchEvent(new Event('tixfly-auth-change'));
  } catch {
    // Ignore storage quota issues
  }
}

export function logoutOrganizer(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY);
    window.dispatchEvent(new Event('tixfly-auth-change'));
  } catch {
    // Ignore storage quota issues
  }
}

export function registerOrganizerAccount(
  data: Omit<OrganizerAccount, 'id' | 'createdAt'>,
): OrganizerAccount {
  const existing = loadOrganizers();
  const normalizedEmail = data.email.trim().toLowerCase();
  const foundIdx = existing.findIndex(
    (o) => o.email.toLowerCase() === normalizedEmail,
  );

  const account: OrganizerAccount = {
    ...data,
    email: normalizedEmail,
    micrositeUrl: data.micrositeUrl.trim() || DEFAULT_MICROSITE_URL,
    id:
      foundIdx >= 0
        ? existing[foundIdx].id
        : `org-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: foundIdx >= 0 ? existing[foundIdx].createdAt : new Date().toISOString(),
  };

  if (foundIdx >= 0) {
    existing[foundIdx] = account;
    saveOrganizers(existing);
  } else {
    saveOrganizers([account, ...existing]);
  }

  setCurrentOrganizerSession(account.id);
  return account;
}

export function authenticateOrganizer(
  email: string,
  password: string,
): { ok: true; account: OrganizerAccount } | { ok: false; error: string } {
  const normalizedEmail = email.trim().toLowerCase();
  const account = loadOrganizers().find(
    (o) => o.email.toLowerCase() === normalizedEmail,
  );
  if (!account) {
    return { ok: false, error: 'Account not found. Please register first.' };
  }
  if (account.authProvider === 'google' && !account.password) {
    return { ok: false, error: 'This account uses Google Sign-In. Please click Continue with Google.' };
  }
  if (account.password && account.password !== password) {
    return { ok: false, error: 'Incorrect password. Please try again.' };
  }
  setCurrentOrganizerSession(account.id);
  return { ok: true, account };
}

export function findOrganizerByEmail(email: string): OrganizerAccount | undefined {
  const normalizedEmail = email.trim().toLowerCase();
  return loadOrganizers().find((o) => o.email.toLowerCase() === normalizedEmail);
}
