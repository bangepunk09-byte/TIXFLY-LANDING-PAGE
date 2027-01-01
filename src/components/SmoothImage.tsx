import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';

interface SmoothImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'onLoad'> {
  wrapperClassName?: string;
  shimmer?: boolean;
  onImageLoad?: () => void;
}

const LOADED_SRC_CACHE = new Set<string>();

/**
 * Smoothly decodes & reveals images without layout shift or harsh pop-in.
 * Cached or preloaded images render immediately at full opacity with zero flash.
 */
export function SmoothImage({
  src,
  alt = '',
  className = '',
  wrapperClassName = '',
  shimmer = true,
  decoding = 'async',
  loading = 'eager',
  onImageLoad,
  onError,
  ...rest
}: SmoothImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(() => Boolean(src && LOADED_SRC_CACHE.has(src)));

  useEffect(() => {
    if (src && LOADED_SRC_CACHE.has(src)) {
      setLoaded(true);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      if (src) LOADED_SRC_CACHE.add(src);
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  const markLoaded = () => {
    if (src) LOADED_SRC_CACHE.add(src);
    setLoaded(true);
    onImageLoad?.();
  };

  return (
    <span className={`relative block overflow-hidden ${wrapperClassName}`}>
      {shimmer && !loaded && (
        <span
          aria-hidden="true"
          className="tixfly-img-shimmer pointer-events-none absolute inset-0"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        decoding={decoding}
        onLoad={markLoaded}
        onError={(e) => {
          setLoaded(true);
          onError?.(e);
        }}
        className={`transition-opacity duration-200 ease-out will-change-[opacity] ${
          loaded ? 'opacity-100' : 'opacity-0'
        } ${className}`}
        {...rest}
      />
    </span>
  );
}

/**
 * Silently warms browser image cache after initial paint so hero crossfades,
 * product banners, and simulator photos appear instantaneously on scroll or navigation.
 */
export function preloadImages(urls: string[]): void {
  if (typeof window === 'undefined') return;
  const unique = Array.from(new Set(urls.filter(Boolean)));
  for (const url of unique) {
    if (LOADED_SRC_CACHE.has(url)) continue;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      LOADED_SRC_CACHE.add(url);
      if (typeof img.decode === 'function') {
        void img.decode().catch(() => {});
      }
    };
    img.src = url;
  }
}
