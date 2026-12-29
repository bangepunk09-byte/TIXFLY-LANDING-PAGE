import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';

interface SmoothImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'onLoad'> {
  wrapperClassName?: string;
  shimmer?: boolean;
  onImageLoad?: () => void;
}

/**
 * Smoothly decodes & reveals images without layout shift or harsh pop-in.
 * Cached images render immediately at full opacity with zero flash.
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
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  const markLoaded = () => {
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
        className={`transition-opacity duration-300 ease-out will-change-[opacity] ${
          loaded ? 'opacity-100' : 'opacity-0'
        } ${className}`}
        {...rest}
      />
    </span>
  );
}

/**
 * Silently warms browser image cache after initial paint so hero crossfades,
 * product banners, and payment logos appear instantaneously on scroll or navigation.
 */
export function preloadImages(urls: string[]): void {
  if (typeof window === 'undefined') return;
  const unique = Array.from(new Set(urls.filter(Boolean)));
  for (const url of unique) {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  }
}
