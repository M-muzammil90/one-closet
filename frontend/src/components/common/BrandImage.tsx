import { useEffect, useState } from 'react';
import { FOCAL_PRESET_CLASSES, TONE_PRESET_CLASSES } from '../../data/assets';
import type { ImageFocalPreset, ImageTonePreset } from '../../types';
import { cn } from '../../utils/format';

interface BrandImageProps {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  preset?: ImageFocalPreset;
  tone?: ImageTonePreset;
  fit?: 'cover' | 'contain';
  className?: string;
  containerClassName?: string;
  loading?: 'lazy' | 'eager';
  fallbackLabel?: string;
}

function optimizeCloudinaryUrl(url?: string): string | undefined {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
    return url;
  }
  const [prefix, rest] = url.split('/image/upload/');
  if (!rest || rest.startsWith('f_auto') || rest.includes(',f_auto')) return url;
  return `${prefix}/image/upload/f_auto,q_auto/${rest}`;
}

export function BrandImage({
  src,
  fallbackSrc,
  alt,
  preset = 'center',
  tone = 'natural',
  fit = 'cover',
  className,
  containerClassName,
  loading = 'lazy',
  fallbackLabel = 'ZAVRENO',
}: BrandImageProps) {
  const [failedPrimary, setFailedPrimary] = useState(false);
  const [failedFallback, setFailedFallback] = useState(false);

  useEffect(() => {
    setFailedPrimary(false);
    setFailedFallback(false);
  }, [src, fallbackSrc]);

  const rawActiveSrc = !failedPrimary && src ? src : !failedFallback ? fallbackSrc : undefined;
  const activeSrc = optimizeCloudinaryUrl(rawActiveSrc);

  if (!activeSrc) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'flex h-full w-full flex-col items-center justify-center bg-[#F6F2EB] text-[#777777]',
          containerClassName
        )}
      >
        <span className="font-display text-xs tracking-[0.26em] text-[#171717]">
          {fallbackLabel}
        </span>
        <span className="mt-1.5 text-[11px] text-[#777777]">Image unavailable</span>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        if (!failedPrimary && src) {
          setFailedPrimary(true);
        } else {
          setFailedFallback(true);
        }
      }}
      className={cn(
        'h-full w-full',
        fit === 'contain' ? 'object-contain' : 'object-cover',
        FOCAL_PRESET_CLASSES[preset],
        TONE_PRESET_CLASSES[tone],
        className
      )}
    />
  );
}
