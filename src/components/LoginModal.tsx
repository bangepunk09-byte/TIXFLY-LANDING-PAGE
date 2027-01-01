import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { lazyWithRetry } from '../lib/lazyWithRetry';

const AuthPopupModal = lazyWithRetry(() =>
  import('./AuthPopupModal').then((m) => ({ default: m.AuthPopupModal })),
);

export type AuthModalMode = 'login' | 'register';

interface AuthModalContextValue {
  isOpen: boolean;
  mode: AuthModalMode;
  openLoginModal: (onSuccess?: (() => void) | unknown) => void;
  openRegisterModal: (onSuccess?: (() => void) | unknown) => void;
  closeAuthModal: () => void;
}

const AuthModalContext = createContext<AuthModalContextValue>({
  isOpen: false,
  mode: 'login',
  openLoginModal: () => {},
  openRegisterModal: () => {},
  closeAuthModal: () => {},
});

export function useAuthModal() {
  return useContext(AuthModalContext);
}

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [mode, setMode] = useState<AuthModalMode>('login');
  const [afterAuthCallback, setAfterAuthCallback] = useState<(() => void) | null>(null);

  const openLoginModal = useCallback((onSuccess?: (() => void) | unknown) => {
    setAfterAuthCallback(() => (typeof onSuccess === 'function' ? (onSuccess as () => void) : null));
    setMode('login');
    setHasOpened(true);
    setIsOpen(true);
  }, []);

  const openRegisterModal = useCallback((onSuccess?: (() => void) | unknown) => {
    setAfterAuthCallback(() => (typeof onSuccess === 'function' ? (onSuccess as () => void) : null));
    setMode('register');
    setHasOpened(true);
    setIsOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsOpen(false);
    setAfterAuthCallback(null);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, closeAuthModal]);

  useEffect(() => {
    const onDocumentClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href) return;
      if (href === '/login') {
        e.preventDefault();
        openLoginModal();
      } else if (href === '/register') {
        e.preventDefault();
        openRegisterModal();
      }
    };
    document.addEventListener('click', onDocumentClick, true);
    return () => document.removeEventListener('click', onDocumentClick, true);
  }, [openLoginModal, openRegisterModal]);

  return (
    <AuthModalContext.Provider
      value={{ isOpen, mode, openLoginModal, openRegisterModal, closeAuthModal }}
    >
      {children}
      {hasOpened && (
        <Suspense fallback={null}>
          <AuthPopupModal
            isOpen={isOpen}
            mode={mode}
            onSwitchMode={setMode}
            onClose={closeAuthModal}
            onAuthSuccess={afterAuthCallback}
          />
        </Suspense>
      )}
    </AuthModalContext.Provider>
  );
}
