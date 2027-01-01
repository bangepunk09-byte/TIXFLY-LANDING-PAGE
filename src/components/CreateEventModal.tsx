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
import type { EventCategory } from '../types/tixfly';

const CreateEventPopupDialog = lazyWithRetry(() =>
  import('./CreateEventPopupDialog').then((m) => ({ default: m.CreateEventPopupDialog })),
);

export interface CreateEventModalOptions {
  product?: string;
  module?: string;
  modules?: string[];
  eventId?: string;
  mode?: 'ticketing' | 'standalone';
  seatmap?: boolean;
  category?: EventCategory;
  scale?: 'small' | 'medium' | 'large';
  venue?: string;
  city?: string;
}

interface CreateEventModalContextValue {
  isOpen: boolean;
  openCreateEventModal: (options?: CreateEventModalOptions) => void;
  closeCreateEventModal: () => void;
}

const CreateEventModalContext = createContext<CreateEventModalContextValue>({
  isOpen: false,
  openCreateEventModal: () => {},
  closeCreateEventModal: () => {},
});

export function useCreateEventModal() {
  return useContext(CreateEventModalContext);
}

const CATEGORIES: EventCategory[] = [
  'Music & Concerts',
  'Arena & Sports',
  'Brand Activation',
  'Exhibitions & Expos',
  'Theme Park & Attractions',
  'Hybrid & Virtual Events',
  'Conference & Seminars',
  'Tours & Experiences',
];

function parseCreateOrPurchaseHref(rawHref: string): CreateEventModalOptions | null {
  try {
    const parsed = new URL(rawHref, window.location.origin);
    if (parsed.origin !== window.location.origin) return null;
    if (parsed.pathname !== '/create-event' && parsed.pathname !== '/purchase') {
      return null;
    }
    const sp = parsed.searchParams;
    const modulesRaw = sp.get('modules');
    const modeRaw = sp.get('mode');
    const categoryRaw = sp.get('category') as EventCategory | null;
    return {
      product: sp.get('product') || undefined,
      module: sp.get('module') || undefined,
      modules: modulesRaw
        ? modulesRaw
            .split(',')
            .map((m) => m.trim())
            .filter(Boolean)
        : undefined,
      eventId: sp.get('eventId') || undefined,
      mode: modeRaw === 'standalone' ? 'standalone' : modeRaw === 'ticketing' ? 'ticketing' : undefined,
      seatmap: sp.get('seatmap') === 'embed',
      category:
        categoryRaw && CATEGORIES.includes(categoryRaw) ? categoryRaw : undefined,
      venue: sp.get('venue') || undefined,
      city: sp.get('city') || undefined,
    };
  } catch {
    return null;
  }
}

export function CreateEventModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [modalOptions, setModalOptions] = useState<CreateEventModalOptions>({});
  const [openKey, setOpenKey] = useState(0);

  const openCreateEventModal = useCallback((options?: CreateEventModalOptions) => {
    setModalOptions(options ?? {});
    setOpenKey((k) => k + 1);
    setHasOpened(true);
    setIsOpen(true);
  }, []);

  const closeCreateEventModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    const onDocumentClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const rawHref = anchor.getAttribute('href');
      if (!rawHref) return;
      const parsedOptions = parseCreateOrPurchaseHref(rawHref);
      if (!parsedOptions) return;

      e.preventDefault();
      openCreateEventModal(parsedOptions);
    };

    document.addEventListener('click', onDocumentClick, true);
    return () => document.removeEventListener('click', onDocumentClick, true);
  }, [openCreateEventModal]);

  return (
    <CreateEventModalContext.Provider
      value={{ isOpen, openCreateEventModal, closeCreateEventModal }}
    >
      {children}
      {hasOpened && (
        <Suspense fallback={null}>
          <CreateEventPopupDialog
            key={openKey}
            isOpen={isOpen}
            options={modalOptions}
            onClose={closeCreateEventModal}
          />
        </Suspense>
      )}
    </CreateEventModalContext.Provider>
  );
}
