import type { ImagePosition, OrderStatus, SiteSettings, TextAlignment } from '../types';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function formatPrice(amount: number, settings?: Pick<SiteSettings, 'currencySymbol' | 'currencyCode'>): string {
  const symbol = settings?.currencySymbol ?? 'Rs.';
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `${symbol} ${formatted}`;
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function cmToInches(cm: number): string {
  return (cm / 2.54).toFixed(1);
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; shortLabel: string; description: string; toneClass: string }
> = {
  order_placed: {
    label: 'Order Placed',
    shortLabel: 'Placed',
    description: 'Order recorded in local demonstration queue.',
    toneClass: 'text-[#171717] bg-[#F5F5F2] border-[#E8E8E5]',
  },
  confirmed: {
    label: 'Confirmed',
    shortLabel: 'Confirmed',
    description: 'Order details verified and ready for preparation.',
    toneClass: 'text-[#343B2E] bg-[#ECECE7] border-[#D7DDD0]',
  },
  processing: {
    label: 'Processing',
    shortLabel: 'Processing',
    description: 'Garments are being inspected and prepared at dispatch.',
    toneClass: 'text-[#343B2E] bg-[#ECECE7] border-[#D7DDD0]',
  },
  packed: {
    label: 'Packed',
    shortLabel: 'Packed',
    description: 'Items are folded, wrapped, and sealed for handover.',
    toneClass: 'text-[#343B2E] bg-[#E8ECE3] border-[#CBD3C2]',
  },
  shipped: {
    label: 'Shipped',
    shortLabel: 'Shipped',
    description: 'Demo parcel handed over for transit.',
    toneClass: 'text-[#1E3A5F] bg-[#EEF3F8] border-[#D5E1EE]',
  },
  out_for_delivery: {
    label: 'Out for Delivery',
    shortLabel: 'Out for Delivery',
    description: 'Demo parcel scheduled for arrival today.',
    toneClass: 'text-[#6B4A12] bg-[#FAF4E8] border-[#EADBC0]',
  },
  delivered: {
    label: 'Delivered',
    shortLabel: 'Delivered',
    description: 'Demo shipment marked as delivered.',
    toneClass: 'text-[#23452C] bg-[#EAF2EC] border-[#C9DFCE]',
  },
};

export function getOverlayClass(strength: number, theme: 'light' | 'dark' = 'light'): string {
  if (theme === 'dark') {
    if (strength <= 0) return 'bg-white/0';
    if (strength <= 15) return 'bg-gradient-to-r from-white/35 via-white/10 to-transparent';
    if (strength <= 30) return 'bg-gradient-to-r from-white/55 via-white/25 to-transparent';
    if (strength <= 45) return 'bg-gradient-to-r from-white/70 via-white/35 to-transparent';
    return 'bg-gradient-to-r from-white/85 via-white/45 to-white/10';
  }
  if (strength <= 0) return 'bg-black/0';
  if (strength <= 15) return 'bg-gradient-to-t from-black/35 via-black/15 to-transparent';
  if (strength <= 25) return 'bg-gradient-to-t from-black/50 via-black/25 to-black/10';
  if (strength <= 40) return 'bg-gradient-to-t from-black/65 via-black/35 to-black/15';
  if (strength <= 55) return 'bg-gradient-to-t from-black/75 via-black/45 to-black/25';
  if (strength <= 70) return 'bg-gradient-to-t from-black/82 via-black/58 to-black/35';
  return 'bg-black/80';
}

export function getImagePositionClass(position: ImagePosition): string {
  switch (position) {
    case 'top':
      return 'object-top';
    case 'bottom':
      return 'object-bottom';
    case 'left':
      return 'object-left';
    case 'right':
      return 'object-right';
    case 'top-right':
      return 'object-[78%_16%]';
    case 'center-right':
      return 'object-[70%_28%]';
    default:
      return 'object-center';
  }
}

export function getTextAlignClasses(alignment: TextAlignment): {
  wrapper: string;
  content: string;
  actions: string;
} {
  switch (alignment) {
    case 'center':
      return {
        wrapper: 'items-center text-center',
        content: 'mx-auto text-center',
        actions: 'justify-center',
      };
    case 'right':
      return {
        wrapper: 'items-end text-right',
        content: 'ml-auto text-right',
        actions: 'justify-end',
      };
    default:
      return {
        wrapper: 'items-start text-left',
        content: 'mr-auto text-left',
        actions: 'justify-start',
      };
  }
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

export function getSafeLink(link?: string): string {
  if (!link) return '/shop';
  const trimmed = link.trim();
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '/shop';
  }
  return '/shop';
}

export function isFabricOrderItem(item: { slug: string; sku: string }): boolean {
  return item.slug === 'fabrics' || item.sku.startsWith('FAB-');
}

export function getOrderItemPath(item: { slug: string; sku: string }): string {
  return isFabricOrderItem(item) ? '/fabrics#fabric-catalog' : `/product/${item.slug}`;
}

export function getOrderItemVariantLabel(item: {
  slug: string;
  sku: string;
  size: string;
}): string {
  return isFabricOrderItem(item) ? 'Unstitched Cut (3m)' : `Size ${item.size}`;
}

export function formatLongDate(iso: string): string {
  if (!iso) return '';
  try { return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }); }
  catch { return iso; }
}
