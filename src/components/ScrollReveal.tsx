import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

export type RevealDirection = 'up' | 'down' | 'left' | 'right' | 'scale' | 'none';

interface ScrollRevealProps {
  children: ReactNode;
  direction?: RevealDirection;
  delay?: number;
  duration?: number;
  distance?: number;
  className?: string;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function ScrollReveal({
  children,
  direction = 'up',
  delay = 0,
  duration = 0.56,
  distance = 26,
  className,
}: ScrollRevealProps) {
  const hiddenOffset =
    direction === 'up'
      ? { y: distance, x: 0, scale: 1 }
      : direction === 'down'
        ? { y: -distance, x: 0, scale: 1 }
        : direction === 'left'
          ? { x: -distance, y: 0, scale: 1 }
          : direction === 'right'
            ? { x: distance, y: 0, scale: 1 }
            : direction === 'scale'
              ? { x: 0, y: 18, scale: 0.96 }
              : { x: 0, y: 0, scale: 1 };

  return (
    <motion.div
      initial={{ opacity: 0, ...hiddenOffset }}
      whileInView={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration, delay, ease: EASE_OUT_EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
