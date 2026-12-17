import { useEffect, useState } from 'react';
import { FOCAL_PRESET_CLASSES, TONE_PRESET_CLASSES } from '../../data/assets';
import type { ImageFocalPreset, ImageTonePreset } from '../../types';
import { cn } from '../../utils/format';

interface BrandImageProps {
  src?: string;
  alt: string;
  preset?: ImageFocalPreset;
  tone?: ImageTonePreset;
  className?: string;
  containerClassName?: string;
  loading?: 'lazy' | 'eager';
  fallbackLabel?: string;
}

export function BrandImage({
  src,
  alt,
  preset = 'center',
  tone = 'natural',
  className,
  containerClassName,
  loading = 'lazy',
  fallbackLabel = 'MUZAVE',
}: BrandImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'flex h-full w-full flex-col items-center justify-center bg-[#F5F5F2] text-[#777777]',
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
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn(
        'h-full w-full object-cover',
        FOCAL_PRESET_CLASSES[preset],
        TONE_PRESET_CLASSES[tone],
        className
      )}
    />
  );
}
