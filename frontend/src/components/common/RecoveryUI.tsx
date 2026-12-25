import { AlertCircle, RefreshCw, WifiOff, X } from 'lucide-react';
import { useConnectivityStore } from '../../store/useConnectivityStore';
import { cn } from '../../utils/format';
import { ZevranoLoader } from './ZevranoLoader';

interface RetryButtonProps {
  onRetry: () => void;
  loading?: boolean;
  label?: string;
  className?: string;
}

export function RetryButton({
  onRetry,
  loading = false,
  label = 'Retry',
  className,
}: RetryButtonProps) {
  return (
    <button
      type="button"
      onClick={onRetry}
      disabled={loading}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full border border-[#171717] bg-white px-4 text-xs font-medium text-[#171717] transition-colors hover:bg-[#171717] hover:text-white disabled:opacity-50',
        className
      )}
    >
      <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
      <span>{loading ? 'Retrying…' : label}</span>
    </button>
  );
}

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-dashed border-[#D8D8D2] bg-[#F5F5F5] px-6 py-10 text-center',
        className
      )}
    >
      <p className="font-display text-base font-medium text-[#171717]">{title}</p>
      {description && (
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#77736D]">
          {description}
        </p>
      )}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

interface SectionErrorProps {
  message?: string;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}

export function SectionError({
  message = 'Some content is temporarily unavailable.',
  onRetry,
  retrying = false,
  className,
}: SectionErrorProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#E8E3DC] bg-[#F5F5F5] px-6 py-8 text-center sm:flex-row sm:text-left',
        className
      )}
    >
      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8E3DC] text-[#8C7258]">
          <AlertCircle className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-medium text-[#171717]">{message}</p>
          <p className="mt-0.5 text-xs text-[#77736D]">
            Your storefront navigation remains active. You can try loading this section again.
          </p>
        </div>
      </div>
      {onRetry && <RetryButton onRetry={onRetry} loading={retrying} className="shrink-0" />}
    </div>
  );
}

interface OfflineNoticeProps {
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export function OfflineNotice({ onRetry, onDismiss, className }: OfflineNoticeProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'border-b border-[#E8E3DC] bg-[#F6F2EB] text-[#171717]',
        className
      )}
    >
      <div className="mz-container flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
        <div className="flex items-center gap-2 text-[#444441]">
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#A58B70]" />
          <span>
            You appear to be offline — displaying ZEVRANO brand presentation and any saved catalog items.
          </span>
        </div>
        <div className="flex items-center gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-full border border-[#D4D6CE] bg-white px-3 py-1 text-[11px] font-medium text-[#171717] hover:border-[#171717]"
            >
              Retry
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss offline notice"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#77736D] hover:bg-[#E8E3DC] hover:text-[#171717]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface ServiceUnavailableOverlayProps {
  visible: boolean;
  onTryAgain: () => Promise<void> | void;
  retrying?: boolean;
  retryMessage?: string;
}

/**
 * Full-page database / API outage state built around the existing ZAVRENO
 * loader component (same emblem animation, wordmark, star rule and bar).
 */
export function ServiceUnavailableOverlay({
  visible,
  onTryAgain,
  retrying = false,
  retryMessage,
}: ServiceUnavailableOverlayProps) {
  if (!visible) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="zavreno-service-unavailable-title"
      aria-describedby="zavreno-service-unavailable-description"
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#070707] px-6 text-center"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 42%, rgba(212, 175, 55, 0.09) 0%, rgba(7, 7, 7, 0.98) 62%, #050505 100%)',
      }}
    >
      <ZevranoLoader size="xl" variant="dark" showWordmark showBar />

      <div className="mt-10 max-w-md">
        <h1
          id="zavreno-service-unavailable-title"
          className="font-display text-2xl font-medium tracking-[0.06em] text-white sm:text-3xl"
        >
          We'll Be Back Soon
        </h1>
        <p
          id="zavreno-service-unavailable-description"
          className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-white/65"
        >
          We're experiencing a temporary connection issue. Our store will be available again shortly.
        </p>
        {retryMessage && (
          <p role="status" aria-live="polite" className="mt-3 text-xs text-[#E6C36A]">
            {retryMessage}
          </p>
        )}
        <button
          type="button"
          onClick={() => void onTryAgain()}
          disabled={retrying}
          className="mt-8 inline-flex h-11 min-w-[164px] items-center justify-center rounded-full border border-[#D4AF37]/60 bg-[#D4AF37] px-7 text-xs font-semibold uppercase tracking-[0.16em] text-[#0B0B0B] transition-colors hover:bg-[#E9CA7A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E9CA7A] disabled:cursor-wait disabled:opacity-60"
        >
          {retrying ? 'Connecting…' : 'Try Again'}
        </button>
        <p className="mt-5 text-[11px] tracking-[0.12em] text-white/40 uppercase">
          Your cart and account details are safe
        </p>
      </div>
    </div>
  );
}

interface ConnectionStatusProps {
  degraded?: boolean;
  onRetryAll?: () => void;
  retrying?: boolean;
}

export function ConnectionStatus({
  degraded = false,
  onRetryAll,
  retrying = false,
}: ConnectionStatusProps) {
  const isOnline = useConnectivityStore((s) => s.isOnline);
  const noticeDismissed = useConnectivityStore((s) => s.noticeDismissed);
  const dismissNotice = useConnectivityStore((s) => s.dismissNotice);

  if (noticeDismissed) return null;

  if (!isOnline) {
    return <OfflineNotice onRetry={onRetryAll} onDismiss={dismissNotice} />;
  }

  if (!degraded) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-[#E8E3DC] bg-[#F5F5F5] text-[#171717]"
    >
      <div className="mz-container flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
        <div className="flex items-center gap-2 text-[#444441]">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#A58B70]" />
          <span>Some content is temporarily unavailable. Showing saved brand &amp; cached data.</span>
        </div>
        <div className="flex items-center gap-2">
          {onRetryAll && (
            <RetryButton
              onRetry={onRetryAll}
              loading={retrying}
              label="Refresh"
              className="h-7 px-3 text-[11px]"
            />
          )}
          <button
            type="button"
            onClick={dismissNotice}
            aria-label="Dismiss status notice"
            className="flex h-6 w-6 items-center justify-center rounded-full text-[#77736D] hover:bg-[#E8E3DC] hover:text-[#171717]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
