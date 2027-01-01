import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';

interface TransitionContextValue {
  triggerLogoReturnHome: (e?: MouseEvent<HTMLElement>) => void;
}

const PageTransitionContext = createContext<TransitionContextValue>({
  triggerLogoReturnHome: () => undefined,
});

export function usePageTransition() {
  return useContext(PageTransitionContext);
}

interface WipeState {
  phase: 'expanding' | 'revealing';
  x: number;
  y: number;
  radius: number;
  id: number;
}

export function PageTransitionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [wipe, setWipe] = useState<WipeState | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const triggerLogoReturnHome = useCallback(
    (e?: MouseEvent<HTMLElement>) => {
      // Already on home page: smooth scroll back to top
      if (location.pathname === '/') {
        if (e) e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      // Respect reduced motion preferences
      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        if (e) e.preventDefault();
        navigate('/');
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }

      if (e) e.preventDefault();
      clearTimers();

      // Calculate exact logo center coordinates for circular reveal
      let cx = 88;
      let cy = 38;
      if (e?.currentTarget) {
        const rect = e.currentTarget.getBoundingClientRect();
        cx = rect.left + rect.width / 2;
        cy = rect.top + rect.height / 2;
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const maxX = Math.max(cx, vw - cx);
      const maxY = Math.max(cy, vh - cy);
      const radius = Math.hypot(maxX, maxY) + 40;
      const id = Date.now();

      setWipe({ phase: 'expanding', x: cx, y: cy, radius, id });

      // Navigate silently once the curtain fully covers the viewport
      const navTimer = window.setTimeout(() => {
        navigate('/');
        window.scrollTo({ top: 0, behavior: 'auto' });
      }, 330);

      // Begin smooth reveal into the freshly mounted Home Hero
      const revealTimer = window.setTimeout(() => {
        setWipe((prev) => (prev && prev.id === id ? { ...prev, phase: 'revealing' } : prev));
      }, 420);

      // Clean up overlay
      const doneTimer = window.setTimeout(() => {
        setWipe((prev) => (prev && prev.id === id ? null : prev));
      }, 840);

      timersRef.current.push(navTimer, revealTimer, doneTimer);
    },
    [location.pathname, navigate],
  );

  return (
    <PageTransitionContext.Provider value={{ triggerLogoReturnHome }}>
      {children}

      {/* Circular Brand Wipe overlay triggered from TixFly logo */}
      <AnimatePresence>
        {wipe && (
          <motion.div
            key={wipe.id}
            aria-hidden="true"
            initial={{
              clipPath: `circle(0px at ${wipe.x}px ${wipe.y}px)`,
              opacity: 1,
            }}
            animate={
              wipe.phase === 'expanding'
                ? {
                    clipPath: `circle(${wipe.radius}px at ${wipe.x}px ${wipe.y}px)`,
                    opacity: 1,
                  }
                : {
                    clipPath: `circle(${wipe.radius}px at ${wipe.x}px ${wipe.y}px)`,
                    opacity: 0,
                  }
            }
            exit={{ opacity: 0 }}
            transition={
              wipe.phase === 'expanding'
                ? { duration: 0.36, ease: [0.65, 0, 0.35, 1] }
                : { duration: 0.4, ease: [0.16, 1, 0.3, 1] }
            }
            className="pointer-events-none fixed inset-0 z-[120] bg-gradient-to-br from-[#171236] via-deep-purple to-brand"
          />
        )}
      </AnimatePresence>
    </PageTransitionContext.Provider>
  );
}

/** Smooth Fade transition — hero routes hug top:0 with zero vertical gap flash */
export function RouteTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const isHeroRoute =
    pathname === '/' ||
    pathname === '/events' ||
    /^\/products\/[^/]+$/.test(pathname);
  const transitionKey = pathname.startsWith('/products/')
    ? '/products/:slug'
    : pathname.startsWith('/case-studies/')
      ? '/case-studies/:slug'
      : pathname;

  return (
    <motion.div
      key={transitionKey}
      initial={isHeroRoute ? { opacity: 0.01 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className="flex-1 will-change-[opacity,transform]"
    >
      {children}
    </motion.div>
  );
}
