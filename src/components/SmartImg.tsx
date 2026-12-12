import React, { forwardRef, useEffect, useRef, useState } from 'react';
import {
  evictCachedMediaUrl,
  getCachedMediaUrl,
  isMediaUri,
  resolveMediaUrl,
} from '../utils/mediaStorage';

export interface SmartImgProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string;
  fallbackSrc?: string;
}

const TRANSPARENT_PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const MAX_AUTO_RETRIES = 2;
const RETRY_DELAYS_MS = [500, 1500];

export const SmartImg = forwardRef<HTMLImageElement, SmartImgProps>(function SmartImg(
  { src, fallbackSrc, onError, ...rest },
  forwardedRef,
) {
  const [usedFallback, setUsedFallback] = useState(false);
  const [prevProps, setPrevProps] = useState({ src, fallbackSrc });
  const [resolvedMedia, setResolvedMedia] = useState<{ raw: string; url: string }>({
    raw: '',
    url: '',
  });
  const [resolutionFailed, setResolutionFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [blobRecoveredOnce, setBlobRecoveredOnce] = useState(false);

  const imgElRef = useRef<HTMLImageElement | null>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  // Synchronously reset state when src or fallbackSrc changes
  if (prevProps.src !== src || prevProps.fallbackSrc !== fallbackSrc) {
    setPrevProps({ src, fallbackSrc });
    setUsedFallback(false);
    setResolutionFailed(false);
    setRetryCount(0);
    setBlobRecoveredOnce(false);
  }

  const activeRawSrc =
    usedFallback && fallbackSrc && fallbackSrc !== src ? fallbackSrc : src || fallbackSrc || '';

  const isMedia = isMediaUri(activeRawSrc);
  const syncCached = isMedia ? getCachedMediaUrl(activeRawSrc) : '';

  const setMergedRef = (el: HTMLImageElement | null) => {
    imgElRef.current = el;
    if (typeof forwardedRef === 'function') {
      forwardedRef(el);
    } else if (forwardedRef) {
      forwardedRef.current = el;
    }
  };

  useEffect(() => {
    if (!activeRawSrc || !isMediaUri(activeRawSrc)) {
      return;
    }
    const cached = getCachedMediaUrl(activeRawSrc);
    if (cached) {
      setResolvedMedia({ raw: activeRawSrc, url: cached });
      setResolutionFailed(false);
      return;
    }

    let cancelled = false;
    let retryTimer: number | null = null;

    void resolveMediaUrl(activeRawSrc)
      .then((url) => {
        if (!cancelled) {
          setResolutionFailed(false);
          setResolvedMedia({ raw: activeRawSrc, url });
        }
      })
      .catch(() => {
        if (cancelled) return;
        if (retryCount < MAX_AUTO_RETRIES) {
          const delay = RETRY_DELAYS_MS[retryCount] ?? 1500;
          retryTimer = window.setTimeout(() => {
            if (!cancelled) {
              setRetryCount((c) => c + 1);
            }
          }, delay);
          return;
        }
        if (!usedFallback && fallbackSrc && fallbackSrc !== activeRawSrc) {
          setRetryCount(0);
          setBlobRecoveredOnce(false);
          setUsedFallback(true);
        } else {
          setResolutionFailed(true);
          if (imgElRef.current && onErrorRef.current) {
            const target = imgElRef.current;
            onErrorRef.current({
              currentTarget: target,
              target,
            } as unknown as React.SyntheticEvent<HTMLImageElement, Event>);
          }
        }
      });

    return () => {
      cancelled = true;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
    };
  }, [activeRawSrc, fallbackSrc, usedFallback, retryCount]);

  // Auto-recover when the browser comes back online
  useEffect(() => {
    if (!resolutionFailed || !activeRawSrc || !isMediaUri(activeRawSrc)) {
      return;
    }
    const handleOnline = () => {
      setResolutionFailed(false);
      setRetryCount((c) => c + 1);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [resolutionFailed, activeRawSrc]);

  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    // Self-heal evicted blob URLs for media:// assets by evicting and re-fetching once
    if (isMediaUri(activeRawSrc) && !blobRecoveredOnce) {
      evictCachedMediaUrl(activeRawSrc);
      setBlobRecoveredOnce(true);
      setResolvedMedia({ raw: '', url: '' });
      setResolutionFailed(false);
      setRetryCount((c) => c + 1);
      return;
    }
    if (!usedFallback && fallbackSrc && fallbackSrc !== activeRawSrc) {
      setRetryCount(0);
      setBlobRecoveredOnce(false);
      setUsedFallback(true);
      return;
    }
    onError?.(e);
  };

  let displaySrc = '';
  if (activeRawSrc) {
    if (!isMedia) {
      displaySrc = activeRawSrc;
    } else if (syncCached) {
      displaySrc = syncCached;
    } else if (!resolutionFailed && resolvedMedia.raw === activeRawSrc) {
      displaySrc = resolvedMedia.url;
    }
  }

  return (
    <img
      ref={setMergedRef}
      src={displaySrc || TRANSPARENT_PIXEL}
      onError={handleImgError}
      {...rest}
    />
  );
});
