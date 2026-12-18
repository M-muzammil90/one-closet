import { X } from 'lucide-react';
import { useShopStore } from '../../store/useShopStore';
import { cn } from '../../utils/format';

export function ToastContainer() {
  const toasts = useShopStore((s) => s.toasts);
  const dismissToast = useShopStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-[60] flex max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'pointer-events-auto flex items-center justify-between gap-3 border px-4 py-3 text-sm mz-animate-fade-up',
            toast.tone === 'error'
              ? 'border-[#8B2E2E] bg-[#171717] text-white'
              : toast.tone === 'olive'
              ? 'border-[#343B2E] bg-[#343B2E] text-white'
              : 'border-[#171717] bg-[#171717] text-white'
          )}
        >
          <span className="leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss message"
            className="shrink-0 text-white/75 transition-colors hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
