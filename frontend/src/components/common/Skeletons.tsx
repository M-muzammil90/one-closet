import { cn } from '../../utils/format';

function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'rounded-lg bg-[#ECECE7] motion-safe:animate-pulse',
        className
      )}
    />
  );
}

export function HeroSkeleton() {
  return (
    <section
      aria-label="Loading featured campaign"
      className="bg-white px-2.5 pt-2.5 pb-1 sm:px-6 lg:px-12 lg:pt-4"
    >
      <div className="relative mx-auto flex h-[420px] w-full max-w-[1440px] items-end overflow-hidden rounded-2xl bg-[#ECECE7] p-6 sm:h-[420px] sm:items-center sm:p-14 md:h-[450px] lg:h-[490px] lg:p-20 xl:h-[520px]">
        <div className="w-full max-w-md space-y-3">
          <SkeletonBlock className="h-3 w-28 rounded-full bg-[#DEDED8]" />
          <SkeletonBlock className="h-9 w-3/4 bg-[#DEDED8] sm:h-12" />
          <SkeletonBlock className="h-4 w-full bg-[#E3E3DD]" />
          <SkeletonBlock className="h-4 w-2/3 bg-[#E3E3DD]" />
          <div className="pt-2 flex gap-2.5">
            <SkeletonBlock className="h-10 w-32 rounded-full bg-[#D8D8D1]" />
            <SkeletonBlock className="h-10 w-28 rounded-full bg-[#E3E3DD]" />
          </div>
        </div>
      </div>
    </section>
  );
}

export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col rounded-2xl border border-[#ECECE7] bg-white p-2 sm:p-2.5"
    >
      <SkeletonBlock className="aspect-[3/4] w-full rounded-xl bg-[#F2F2EE]" />
      <div className="px-1 pb-1 pt-3 space-y-2.5">
        <SkeletonBlock className="h-3.5 w-4/5 rounded bg-[#ECECE7]" />
        <div className="flex items-center justify-between gap-2">
          <div className="space-y-1.5">
            <SkeletonBlock className="h-3.5 w-20 rounded bg-[#E6E6E0]" />
            <SkeletonBlock className="h-2.5 w-14 rounded bg-[#F0F0EC]" />
          </div>
          <SkeletonBlock className="h-8 w-8 rounded-lg bg-[#F2F2EE]" />
        </div>
        <div className="flex items-center gap-1.5 border-t border-[#F4F4F0] pt-2">
          <SkeletonBlock className="h-3.5 w-3.5 rounded-full bg-[#E6E6E0]" />
          <SkeletonBlock className="h-3.5 w-3.5 rounded-full bg-[#E6E6E0]" />
          <SkeletonBlock className="h-2.5 w-12 rounded bg-[#F0F0EC]" />
        </div>
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading products"
      className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:gap-x-4 sm:gap-y-8 md:grid-cols-4 lg:gap-x-5"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <ProductCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function CategoryCardSkeleton() {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-xl border border-[#ECECE7] bg-[#171717]">
      <SkeletonBlock className="aspect-[3/4] w-full rounded-none bg-[#ECECE7]" />
      <div className="bg-[#171717] px-3 py-3">
        <SkeletonBlock className="mx-auto h-3.5 w-2/3 rounded bg-white/20" />
      </div>
    </div>
  );
}

export function CategoryGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading categories"
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <CategoryCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function BannerSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading banner"
      className={cn(
        'w-full overflow-hidden rounded-2xl border border-[#ECECE7] bg-[#F5F5F2] p-6 sm:p-10',
        compact ? 'h-[225px] sm:h-[245px] lg:h-[260px]' : 'min-h-[320px] sm:min-h-[400px]'
      )}
    >
      <div className="flex h-full flex-col justify-end space-y-3">
        <SkeletonBlock className="h-3 w-24 rounded-full bg-[#E6E6E0]" />
        <SkeletonBlock className="h-7 w-1/2 bg-[#E0E0DA]" />
        <SkeletonBlock className="h-9 w-28 rounded-full bg-[#E6E6E0]" />
      </div>
    </div>
  );
}

export function ReviewSkeleton() {
  return (
    <article
      aria-hidden="true"
      className="flex flex-col justify-between rounded-2xl border border-[#E8E8E5] bg-white p-6"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <SkeletonBlock className="h-3.5 w-24 bg-[#ECECE7]" />
          <SkeletonBlock className="h-5 w-24 rounded-full bg-[#F2F2EE]" />
        </div>
        <SkeletonBlock className="h-4 w-3/4 bg-[#E6E6E0]" />
        <SkeletonBlock className="h-3 w-full bg-[#F2F2EE]" />
        <SkeletonBlock className="h-3 w-5/6 bg-[#F2F2EE]" />
      </div>
      <div className="mt-5 space-y-3 border-t border-[#F0F0EC] pt-4">
        <div className="flex justify-between">
          <SkeletonBlock className="h-3 w-24 bg-[#ECECE7]" />
          <SkeletonBlock className="h-3 w-16 bg-[#F2F2EE]" />
        </div>
        <SkeletonBlock className="h-14 w-full rounded-xl bg-[#FAFAF8]" />
      </div>
    </article>
  );
}

export function SectionSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <section className="mz-section">
      <div className="mz-container">
        <div className="mb-6 flex items-end justify-between border-b border-[#E8E8E5] pb-4">
          <div className="space-y-2">
            <SkeletonBlock className="h-3 w-24 rounded-full bg-[#ECECE7]" />
            <SkeletonBlock className="h-7 w-48 bg-[#E6E6E0]" />
          </div>
          <SkeletonBlock className="h-4 w-20 bg-[#ECECE7]" />
        </div>
        <ProductGridSkeleton count={cards} />
      </div>
    </section>
  );
}
