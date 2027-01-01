import { useEffect } from 'react';

const SPOTLIGHT_SELECTOR = '.tixfly-card, .tixfly-spotlight';

/**
 * Global zero-rerender delegated mouse spotlight tracker.
 * Updates --spot-x, --spot-y, and --spot-opacity on any hovered
 * .tixfly-card or .tixfly-spotlight element using requestAnimationFrame.
 */
export function CardSpotlightTracker() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (coarsePointer || reducedMotion) return;

    let activeCard: HTMLElement | null = null;
    let rafId: number | null = null;
    let latestX = 0;
    let latestY = 0;
    let pendingTarget: EventTarget | null = null;

    const flush = () => {
      rafId = null;
      const el =
        pendingTarget instanceof Element
          ? (pendingTarget.closest(SPOTLIGHT_SELECTOR) as HTMLElement | null)
          : null;

      if (activeCard && activeCard !== el) {
        activeCard.style.setProperty('--spot-opacity', '0');
        activeCard = null;
      }

      if (el) {
        const rect = el.getBoundingClientRect();
        const x = latestX - rect.left;
        const y = latestY - rect.top;
        el.style.setProperty('--spot-x', `${x.toFixed(1)}px`);
        el.style.setProperty('--spot-y', `${y.toFixed(1)}px`);
        el.style.setProperty('--spot-opacity', '1');
        activeCard = el;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      latestX = e.clientX;
      latestY = e.clientY;
      pendingTarget = e.target;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    const clearActive = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (activeCard) {
        activeCard.style.setProperty('--spot-opacity', '0');
        activeCard = null;
      }
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', clearActive);
    window.addEventListener('blur', clearActive);

    return () => {
      clearActive();
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', clearActive);
      window.removeEventListener('blur', clearActive);
    };
  }, []);

  return null;
}
