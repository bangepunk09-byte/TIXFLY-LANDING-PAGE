import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface SpenderLeaderboardEntry {
  uid: string;
  displayName: string;
  photoURL: string;
  totalSpendIdr: number;
  orderCount: number;
  lastOrderLabel: string;
}

export interface PointsLeaderboardEntry {
  uid: string;
  displayName: string;
  photoURL: string;
  gamificationPoints: number;
  spinCount: number;
  checkinCount: number;
  lastActivityLabel: string;
}

function sanitizeDisplayName(raw: string | null | undefined, fallback = 'TixFly Guest'): string {
  const cleaned = (raw ?? '').trim().replace(/\s+/g, ' ');
  return (cleaned || fallback).slice(0, 80);
}

function sanitizePhotoUrl(raw: string | null | undefined): string {
  const s = (raw ?? '').trim();
  if (!s) return '';
  if (s.startsWith('https://') || s.startsWith('http://')) {
    return s.slice(0, 500);
  }
  return '';
}

function sanitizeShortLabel(raw: string, maxLen = 80): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, maxLen) || 'Activity';
}

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

const inFlightEnsure = new Map<string, Promise<void>>();

/**
 * Ensures the signed-in Google user has their private user profile and initial
 * public leaderboard entries created cleanly.
 * Deduplicated per UID and executed in an atomic transaction so concurrent
 * auth listeners or tabs never collide and trigger an update-rule rejection.
 */
export async function ensureLiveEventUserDocs(user: User): Promise<void> {
  const uid = user.uid;
  const email = (user.email ?? '').trim().slice(0, 160);
  if (!uid || !email || !user.emailVerified) return;

  const existingPromise = inFlightEnsure.get(uid);
  if (existingPromise) return existingPromise;

  const displayName = sanitizeDisplayName(user.displayName || email.split('@')[0]);
  const photoURL = sanitizePhotoUrl(user.photoURL);

  const userRef = doc(db, 'users', uid);
  const spenderRef = doc(db, 'leaderboards_spender', uid);
  const pointsRef = doc(db, 'leaderboards_points', uid);

  const task = (async () => {
    try {
      await runTransaction(db, async (tx) => {
        const [uSnap, sSnap, pSnap] = await Promise.all([
          tx.get(userRef),
          tx.get(spenderRef),
          tx.get(pointsRef),
        ]);

        if (!uSnap.exists()) {
          tx.set(userRef, {
            uid,
            email,
            displayName,
            photoURL,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (!sSnap.exists()) {
          tx.set(spenderRef, {
            uid,
            displayName,
            photoURL,
            totalSpendIdr: 0,
            orderCount: 0,
            lastOrderLabel: 'Joined Live Event',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (!pSnap.exists()) {
          tx.set(pointsRef, {
            uid,
            displayName,
            photoURL,
            gamificationPoints: 0,
            spinCount: 0,
            checkinCount: 0,
            lastActivityLabel: 'Joined Live Event',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  })();

  inFlightEnsure.set(uid, task);
  try {
    await task;
  } finally {
    inFlightEnsure.delete(uid);
  }
}

export function subscribeSpenderLeaderboard(
  onData: (rows: SpenderLeaderboardEntry[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'leaderboards_spender';
  const q = query(
    collection(db, path),
    where('totalSpendIdr', '>=', 0),
    orderBy('totalSpendIdr', 'desc'),
    limit(10),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: SpenderLeaderboardEntry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid ?? d.id),
          displayName: sanitizeDisplayName(data.displayName),
          photoURL: sanitizePhotoUrl(data.photoURL),
          totalSpendIdr: clampInt(Number(data.totalSpendIdr ?? 0), 0, 1_000_000_000),
          orderCount: clampInt(Number(data.orderCount ?? 0), 0, 100_000),
          lastOrderLabel: sanitizeShortLabel(String(data.lastOrderLabel ?? '')),
        };
      });
      onData(rows);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export function subscribePointsLeaderboard(
  onData: (rows: PointsLeaderboardEntry[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'leaderboards_points';
  const q = query(
    collection(db, path),
    where('gamificationPoints', '>=', 0),
    orderBy('gamificationPoints', 'desc'),
    limit(10),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: PointsLeaderboardEntry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid ?? d.id),
          displayName: sanitizeDisplayName(data.displayName),
          photoURL: sanitizePhotoUrl(data.photoURL),
          gamificationPoints: clampInt(Number(data.gamificationPoints ?? 0), 0, 10_000_000),
          spinCount: clampInt(Number(data.spinCount ?? 0), 0, 100_000),
          checkinCount: clampInt(Number(data.checkinCount ?? 0), 0, 100_000),
          lastActivityLabel: sanitizeShortLabel(String(data.lastActivityLabel ?? '')),
        };
      });
      onData(rows);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export interface UserActivityEntry {
  id: string;
  moduleId: string;
  label: string;
  pointsDelta: number;
  spendDeltaIdr: number;
  createdAtMs: number;
}

export function subscribeUserActivities(
  uid: string,
  onData: (rows: UserActivityEntry[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = `users/${uid}/activities`;
  const q = query(
    collection(db, path),
    where('uid', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(20),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: UserActivityEntry[] = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt as { toMillis?: () => number } | undefined;
        return {
          id: d.id,
          moduleId: String(data.moduleId ?? 'event'),
          label: sanitizeShortLabel(String(data.label ?? 'Activity'), 120),
          pointsDelta: clampInt(Number(data.pointsDelta ?? 0), 0, 25_000),
          spendDeltaIdr: clampInt(Number(data.spendDeltaIdr ?? 0), 0, 10_000_000),
          createdAtMs: typeof ts?.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
      });
      onData(rows);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export async function recordLiveEventPoints(
  user: User,
  opts: {
    moduleId: string;
    label: string;
    pointsDelta: number;
    spinDelta?: number;
    checkinDelta?: number;
  },
): Promise<void> {
  const uid = user.uid;
  const displayName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0]);
  const photoURL = sanitizePhotoUrl(user.photoURL);
  const deltaPts = clampInt(opts.pointsDelta, 0, 25_000);
  const deltaSpin = clampInt(opts.spinDelta ?? 0, 0, 10);
  const deltaCheckin = clampInt(opts.checkinDelta ?? 0, 0, 10);
  const safeModule = opts.moduleId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'event';
  const safeLabel = sanitizeShortLabel(opts.label, 80);

  const pointsRef = doc(db, 'leaderboards_points', uid);
  const actRef = doc(collection(db, 'users', uid, 'activities'));

  let prevPts = 0;
  let prevSpins = 0;
  let prevCheckins = 0;
  let exists = false;
  try {
    const snap = await getDoc(pointsRef);
    if (snap.exists()) {
      exists = true;
      const d = snap.data();
      prevPts = clampInt(Number(d.gamificationPoints ?? 0), 0, 10_000_000);
      prevSpins = clampInt(Number(d.spinCount ?? 0), 0, 100_000);
      prevCheckins = clampInt(Number(d.checkinCount ?? 0), 0, 100_000);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `leaderboards_points/${uid}`);
  }

  try {
    const batch = writeBatch(db);
    if (exists) {
      batch.update(pointsRef, {
        displayName,
        photoURL,
        gamificationPoints: clampInt(prevPts + deltaPts, 0, 10_000_000),
        spinCount: clampInt(prevSpins + deltaSpin, 0, 100_000),
        checkinCount: clampInt(prevCheckins + deltaCheckin, 0, 100_000),
        lastActivityLabel: safeLabel,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(pointsRef, {
        uid,
        displayName,
        photoURL,
        gamificationPoints: deltaPts,
        spinCount: deltaSpin,
        checkinCount: deltaCheckin,
        lastActivityLabel: safeLabel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(actRef, {
      uid,
      moduleId: safeModule,
      label: sanitizeShortLabel(opts.label, 120),
      pointsDelta: deltaPts,
      spendDeltaIdr: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaderboards_points/${uid}`);
  }
}

export async function recordPosFlyOrder(
  user: User,
  opts: {
    itemLabel: string;
    totalIdr: number;
    bonusPoints?: number;
  },
): Promise<void> {
  const uid = user.uid;
  const displayName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0]);
  const photoURL = sanitizePhotoUrl(user.photoURL);
  const deltaSpend = clampInt(opts.totalIdr, 1000, 10_000_000);
  const bonusPts = clampInt(opts.bonusPoints ?? Math.round(deltaSpend / 1000), 0, 5000);
  const safeLabel = sanitizeShortLabel(opts.itemLabel, 80);

  const spenderRef = doc(db, 'leaderboards_spender', uid);
  const pointsRef = doc(db, 'leaderboards_points', uid);
  const actRef = doc(collection(db, 'users', uid, 'activities'));

  let spenderExists = false;
  let prevSpend = 0;
  let prevOrders = 0;
  let pointsExists = false;
  let prevPts = 0;
  let prevSpins = 0;
  let prevCheckins = 0;

  try {
    const [sSnap, pSnap] = await Promise.all([getDoc(spenderRef), getDoc(pointsRef)]);
    if (sSnap.exists()) {
      spenderExists = true;
      const d = sSnap.data();
      prevSpend = clampInt(Number(d.totalSpendIdr ?? 0), 0, 1_000_000_000);
      prevOrders = clampInt(Number(d.orderCount ?? 0), 0, 100_000);
    }
    if (pSnap.exists()) {
      pointsExists = true;
      const d = pSnap.data();
      prevPts = clampInt(Number(d.gamificationPoints ?? 0), 0, 10_000_000);
      prevSpins = clampInt(Number(d.spinCount ?? 0), 0, 100_000);
      prevCheckins = clampInt(Number(d.checkinCount ?? 0), 0, 100_000);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `leaderboards_spender/${uid}`);
  }

  try {
    const batch = writeBatch(db);
    if (spenderExists) {
      batch.update(spenderRef, {
        displayName,
        photoURL,
        totalSpendIdr: clampInt(prevSpend + deltaSpend, 0, 1_000_000_000),
        orderCount: clampInt(prevOrders + 1, 0, 100_000),
        lastOrderLabel: safeLabel,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(spenderRef, {
        uid,
        displayName,
        photoURL,
        totalSpendIdr: deltaSpend,
        orderCount: 1,
        lastOrderLabel: safeLabel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (bonusPts > 0) {
      if (pointsExists) {
        batch.update(pointsRef, {
          displayName,
          photoURL,
          gamificationPoints: clampInt(prevPts + bonusPts, 0, 10_000_000),
          spinCount: prevSpins,
          checkinCount: prevCheckins,
          lastActivityLabel: sanitizeShortLabel(`POSFly +${bonusPts} PTS`, 80),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(pointsRef, {
          uid,
          displayName,
          photoURL,
          gamificationPoints: bonusPts,
          spinCount: 0,
          checkinCount: 0,
          lastActivityLabel: sanitizeShortLabel(`POSFly +${bonusPts} PTS`, 80),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    batch.set(actRef, {
      uid,
      moduleId: 'posFly',
      label: sanitizeShortLabel(`Order: ${opts.itemLabel}`, 120),
      pointsDelta: bonusPts,
      spendDeltaIdr: deltaSpend,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaderboards_spender/${uid}`);
  }
}

export interface GatePassDoc {
  passId: string;
  ownerUid: string;
  ticketCode: string;
  displayName: string;
  status: 'pending' | 'verified';
  verifiedBy?: string;
}

function generatePassId(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let token = 'gp_';
  for (let i = 0; i < bytes.length; i++) {
    token += alphabet[bytes[i] % alphabet.length];
  }
  return token;
}

const GATE_PASS_STORAGE_PREFIX = 'tixfly_gate_pass_id_';
const GATE_UNLOCKED_STORAGE_PREFIX = 'tixfly_gate_unlocked_';
const GATE_SESSION_PASS_PREFIX = 'tixfly_gate_session_pass_';

function createFreshTicketCode(uid: string): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let suffix = '';
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  for (let i = 0; i < bytes.length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `TIX-${uid.slice(0, 4).toUpperCase()}-${suffix}`;
}

export function clearGatePassStorage(uid?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (uid) {
      window.localStorage.removeItem(`${GATE_PASS_STORAGE_PREFIX}${uid}`);
      window.localStorage.removeItem(`${GATE_UNLOCKED_STORAGE_PREFIX}${uid}`);
      window.sessionStorage.removeItem(`${GATE_SESSION_PASS_PREFIX}${uid}`);
      return;
    }
    const localKeys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (
        k &&
        (k.startsWith(GATE_PASS_STORAGE_PREFIX) || k.startsWith(GATE_UNLOCKED_STORAGE_PREFIX))
      ) {
        localKeys.push(k);
      }
    }
    localKeys.forEach((k) => window.localStorage.removeItem(k));

    const sessionKeys: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(GATE_SESSION_PASS_PREFIX)) {
        sessionKeys.push(k);
      }
    }
    sessionKeys.forEach((k) => window.sessionStorage.removeItem(k));
  } catch {
    // Ignore storage restrictions
  }
}

export function markGatePassSessionVerified(uid: string, passId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(`${GATE_SESSION_PASS_PREFIX}${uid}`, passId);
  } catch {
    // Ignore storage restrictions
  }
}

export function isGatePassSessionVerified(uid: string, passId: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(`${GATE_SESSION_PASS_PREFIX}${uid}`) === passId;
  } catch {
    return false;
  }
}

export async function createFreshGatePass(user: User, ticketCode?: string): Promise<GatePassDoc> {
  const uid = user.uid;
  const passId = generatePassId();
  const displayName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0]);
  const safeCode = sanitizeShortLabel(ticketCode || createFreshTicketCode(uid), 32);

  clearGatePassStorage(uid);

  const payload = {
    passId,
    ownerUid: uid,
    ticketCode: safeCode,
    displayName,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'gate_passes', passId), payload);
    try {
      window.localStorage.setItem(`${GATE_PASS_STORAGE_PREFIX}${uid}`, passId);
    } catch {
      // Ignore storage limits
    }
    return {
      passId,
      ownerUid: uid,
      ticketCode: safeCode,
      displayName,
      status: 'pending',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `gate_passes/${passId}`);
  }
}

export async function createOrGetGatePass(user: User, ticketCode?: string): Promise<GatePassDoc> {
  const uid = user.uid;
  let storedId = '';
  try {
    storedId = window.localStorage.getItem(`${GATE_PASS_STORAGE_PREFIX}${uid}`) || '';
  } catch {
    storedId = '';
  }

  if (storedId && storedId.length >= 18 && /^[a-zA-Z0-9_-]+$/.test(storedId)) {
    try {
      const snap = await getDoc(doc(db, 'gate_passes', storedId));
      if (snap.exists()) {
        const d = snap.data();
        const status = d.status === 'verified' ? 'verified' : 'pending';
        // Previously scanned QR from another login/session is consumed ("hangus") -> issue a fresh QR!
        if (status === 'verified' && !isGatePassSessionVerified(uid, storedId)) {
          clearGatePassStorage(uid);
        } else {
          return {
            passId: String(d.passId ?? storedId),
            ownerUid: String(d.ownerUid ?? uid),
            ticketCode: String(d.ticketCode ?? (ticketCode || createFreshTicketCode(uid))),
            displayName: sanitizeDisplayName(d.displayName),
            status,
            verifiedBy: d.verifiedBy ? String(d.verifiedBy) : undefined,
          };
        }
      }
    } catch {
      // Create a fresh pass if previous token could not be loaded
    }
  }

  return createFreshGatePass(user, ticketCode);
}

export function subscribeGatePass(
  passId: string,
  onData: (pass: GatePassDoc | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = `gate_passes/${passId}`;
  return onSnapshot(
    doc(db, 'gate_passes', passId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        passId: String(d.passId ?? passId),
        ownerUid: String(d.ownerUid ?? ''),
        ticketCode: String(d.ticketCode ?? ''),
        displayName: sanitizeDisplayName(d.displayName),
        status: d.status === 'verified' ? 'verified' : 'pending',
        verifiedBy: d.verifiedBy ? String(d.verifiedBy) : undefined,
      });
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    },
  );
}

export async function verifyGatePass(
  passId: string,
  verifiedBy = 'Mobile Gate Scanner',
): Promise<void> {
  const ref = doc(db, 'gate_passes', passId);
  try {
    await updateDoc(ref, {
      status: 'verified',
      verifiedBy: sanitizeShortLabel(verifiedBy, 60),
      verifiedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `gate_passes/${passId}`);
  }
}

export function getLiveEventTicketCode(uid: string): string {
  return `TIX-${uid.slice(0, 6).toUpperCase()}-26`;
}

