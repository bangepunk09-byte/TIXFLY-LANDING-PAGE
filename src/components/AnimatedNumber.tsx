import { useEffect, useRef } from 'react';
import { useInView, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';

interface AnimatedNumberProps {
  value: number;
  format?: (val: number) => string;
  className?: string;
}

const DEFAULT_FORMAT = (val: number) => Math.round(val).toLocaleString('id-ID');

export function AnimatedNumber({
  value,
  format = DEFAULT_FORMAT,
  className,
}: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const formatRef = useRef(format);
  formatRef.current = format;

  const isInView = useInView(ref, { once: true, amount: 0.2 });
  const prefersReducedMotion = useReducedMotion();

  const motionValue = useMotionValue(0);
  const springValue = useSpring(motionValue, {
    stiffness: 110,
    damping: 22,
    mass: 0.7,
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (prefersReducedMotion) {
      motionValue.jump(value);
      el.textContent = formatRef.current(value);
      return;
    }

    if (isInView) {
      motionValue.set(value);
    }
  }, [value, isInView, prefersReducedMotion, motionValue]);

  useEffect(() => {
    const unsubscribe = springValue.on('change', (latest) => {
      if (ref.current) {
        ref.current.textContent = formatRef.current(latest);
      }
    });
    return unsubscribe;
  }, [springValue]);

  // Keep formatting up to date if formatter changes (e.g. language/currency switch)
  useEffect(() => {
    if (ref.current && (prefersReducedMotion || isInView)) {
      ref.current.textContent = format(springValue.get());
    }
  }, [format, prefersReducedMotion, isInView, springValue]);

  return (
    <span ref={ref} className={className}>
      {prefersReducedMotion ? format(value) : format(0)}
    </span>
  );
}
