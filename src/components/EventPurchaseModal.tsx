import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { lazyWithRetry } from '../lib/lazyWithRetry';

const EventPurchaseModalDialog = lazyWithRetry(() =>
  import('./EventPurchasePopupDialog').then((m) => ({ default: m.EventPurchaseModalDialog })),
);

export interface OpenEventPurchaseOptions {
  onCloseNavigateTo?: string;
}

interface EventPurchaseModalContextValue {
  openEventPurchaseModal: (slugOrId: string, options?: OpenEventPurchaseOptions) => void;
  closeEventPurchaseModal: () => void;
  isOpen: boolean;
}

const EventPurchaseModalContext = createContext<EventPurchaseModalContextValue | null>(null);

export function useEventPurchaseModal() {
  const ctx = useContext(EventPurchaseModalContext);
  if (!ctx) {
    throw new Error('useEventPurchaseModal must be used inside EventPurchaseModalProvider');
  }
  return ctx;
}

export function EventPurchaseModalProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [targetKey, setTargetKey] = useState<string | null>(null);
  const [hasOpened, setHasOpened] = useState(false);
  const [closeNavTo, setCloseNavTo] = useState<string | undefined>(undefined);
  const [openSeq, setOpenSeq] = useState(0);

  const openEventPurchaseModal = useCallback(
    (slugOrId: string, options?: OpenEventPurchaseOptions) => {
      setTargetKey(slugOrId);
      setHasOpened(true);
      setCloseNavTo(options?.onCloseNavigateTo);
      setOpenSeq((n) => n + 1);
    },
    [],
  );

  const closeEventPurchaseModal = useCallback(() => {
    const dest = closeNavTo;
    setTargetKey(null);
    setCloseNavTo(undefined);
    if (dest) {
      navigate(dest, { replace: true });
    }
  }, [closeNavTo, navigate]);

  const value = useMemo(
    () => ({
      openEventPurchaseModal,
      closeEventPurchaseModal,
      isOpen: Boolean(targetKey),
    }),
    [openEventPurchaseModal, closeEventPurchaseModal, targetKey],
  );

  return (
    <EventPurchaseModalContext.Provider value={value}>
      {children}
      {hasOpened && (
        <Suspense fallback={null}>
          <EventPurchaseModalDialog
            key={openSeq}
            slugOrId={targetKey}
            onClose={closeEventPurchaseModal}
          />
        </Suspense>
      )}
    </EventPurchaseModalContext.Provider>
  );
}
