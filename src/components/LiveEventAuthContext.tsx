import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { toast } from 'sonner';
import { auth, signInWithGooglePopup, signOutFirebase } from '../lib/firebase';
import {
  clearGatePassStorage,
  ensureLiveEventUserDocs,
  subscribePointsLeaderboard,
  subscribeSpenderLeaderboard,
  type PointsLeaderboardEntry,
  type SpenderLeaderboardEntry,
} from '../lib/liveEventStore';
import {
  findOrganizerByEmail,
  logoutOrganizer,
  registerOrganizerAccount,
  setCurrentOrganizerSession,
} from '../data/auth';
import { DEFAULT_MICROSITE_URL } from '../data/pricingConfig';

function syncFirebaseUserToOrganizerSession(fbUser: User) {
  const email = (fbUser.email ?? '').trim().toLowerCase();
  if (!email) return;
  const existing = findOrganizerByEmail(email);
  if (existing) {
    // Keep existing PIC/business details, only refresh avatar & session
    if (fbUser.photoURL && existing.avatarUrl !== fbUser.photoURL) {
      registerOrganizerAccount({
        ...existing,
        emailVerified: true,
        avatarUrl: fbUser.photoURL,
      });
    } else {
      setCurrentOrganizerSession(existing.id);
    }
    return;
  }
  const displayName = (fbUser.displayName ?? '').trim() || email.split('@')[0] || 'TixFly User';
  registerOrganizerAccount({
    authProvider: 'google',
    clientName: displayName,
    email,
    emailVerified: fbUser.emailVerified,
    picName: displayName,
    picWhatsapp: '',
    micrositeUrl: DEFAULT_MICROSITE_URL,
    avatarUrl: fbUser.photoURL || undefined,
  });
}

interface LiveEventAuthContextValue {
  authReady: boolean;
  authSessionNonce: number;
  user: User | null;
  isSigningIn: boolean;
  spenderBoard: SpenderLeaderboardEntry[];
  pointsBoard: PointsLeaderboardEntry[];
  mySpender: SpenderLeaderboardEntry | null;
  myPoints: PointsLeaderboardEntry | null;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
}

const LiveEventAuthContext = createContext<LiveEventAuthContextValue>({
  authReady: false,
  authSessionNonce: 0,
  user: null,
  isSigningIn: false,
  spenderBoard: [],
  pointsBoard: [],
  mySpender: null,
  myPoints: null,
  signInWithGoogle: async () => null,
  signOutUser: async () => {},
});

export function useLiveEventAuth() {
  return useContext(LiveEventAuthContext);
}

export function LiveEventAuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [authSessionNonce, setAuthSessionNonce] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [spenderBoard, setSpenderBoard] = useState<SpenderLeaderboardEntry[]>([]);
  const [pointsBoard, setPointsBoard] = useState<PointsLeaderboardEntry[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified) {
        syncFirebaseUserToOrganizerSession(nextUser);
        void nextUser
          .getIdToken()
          .then(() => ensureLiveEventUserDocs(nextUser))
          .catch((err) => {
            console.error('Failed to initialize live event user profile:', err);
          });
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid;
  const emailVerified = user?.emailVerified ?? false;

  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setSpenderBoard([]);
      setPointsBoard([]);
      return;
    }

    const unsubSpender = subscribeSpenderLeaderboard(
      (rows) => setSpenderBoard(rows),
      (err) => console.error('Spender leaderboard listener error:', err),
    );
    const unsubPoints = subscribePointsLeaderboard(
      (rows) => setPointsBoard(rows),
      (err) => console.error('Points leaderboard listener error:', err),
    );

    return () => {
      unsubSpender();
      unsubPoints();
    };
  }, [authReady, uid, emailVerified]);

  const signInWithGoogle = useCallback(async () => {
    if (isSigningIn) return null;
    setIsSigningIn(true);
    try {
      clearGatePassStorage();
      const cred = await signInWithGooglePopup();
      clearGatePassStorage(cred.user.uid);
      setAuthSessionNonce((n) => n + 1);
      await cred.user.getIdToken(true);
      syncFirebaseUserToOrganizerSession(cred.user);
      if (cred.user.emailVerified) {
        try {
          await ensureLiveEventUserDocs(cred.user);
        } catch (syncErr) {
          console.error('Failed to sync live event profile after sign-in:', syncErr);
        }
      }
      toast.success(`Welcome, ${cred.user.displayName || cred.user.email}!`);
      return cred.user;
    } catch (err) {
      const code = (err as { code?: string } | null)?.code ?? '';
      const msg = err instanceof Error ? err.message : '';
      if (
        code !== 'auth/popup-closed-by-user' &&
        code !== 'auth/cancelled-popup-request' &&
        !msg.includes('popup-closed-by-user') &&
        !msg.includes('cancelled-popup-request')
      ) {
        if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
          const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';
          toast.error(
            `Domain "${host}" belum didaftarkan di Firebase Authentication → Authorized domains.`,
          );
        } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
          toast.error('Popup login diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.');
        } else {
          toast.error('Google Sign-In gagal. Silakan coba lagi.');
        }
        console.error('Google sign-in error:', err);
      }
      return null;
    } finally {
      setIsSigningIn(false);
    }
  }, [isSigningIn]);

  const signOutUser = useCallback(async () => {
    clearGatePassStorage();
    setAuthSessionNonce((n) => n + 1);
    try {
      await signOutFirebase();
      logoutOrganizer();
      toast.success('Berhasil keluar dari akun.');
    } catch (err) {
      console.error('Sign out error:', err);
      logoutOrganizer();
      toast.error('Gagal keluar akun.');
    }
  }, []);

  const mySpender = useMemo(
    () => (uid ? spenderBoard.find((r) => r.uid === uid) ?? null : null),
    [spenderBoard, uid],
  );
  const myPoints = useMemo(
    () => (uid ? pointsBoard.find((r) => r.uid === uid) ?? null : null),
    [pointsBoard, uid],
  );

  const value = useMemo(
    () => ({
      authReady,
      authSessionNonce,
      user,
      isSigningIn,
      spenderBoard,
      pointsBoard,
      mySpender,
      myPoints,
      signInWithGoogle,
      signOutUser,
    }),
    [
      authReady,
      authSessionNonce,
      user,
      isSigningIn,
      spenderBoard,
      pointsBoard,
      mySpender,
      myPoints,
      signInWithGoogle,
      signOutUser,
    ],
  );

  return (
    <LiveEventAuthContext.Provider value={value}>
      {children}
    </LiveEventAuthContext.Provider>
  );
}
