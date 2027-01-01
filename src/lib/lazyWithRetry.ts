import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/**
 * Wraps React.lazy with automatic exponential-backoff retries so transient
 * Vite dev-proxy hiccups or HTTP 429 bursts recover cleanly instead of failing.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 3,
): LazyExoticComponent<T> {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          const delayMs = 500 * Math.pow(2, attempt);
          await new Promise((resolve) => window.setTimeout(resolve, delayMs));
        }
      }
    }
    throw lastError;
  });
}
