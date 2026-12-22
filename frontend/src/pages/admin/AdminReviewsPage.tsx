import { useState } from 'react';
import { BadgeCheck, Star, Trash2 } from 'lucide-react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useShopStore } from '../../store/useShopStore';
import type { ReviewStatus } from '../../types';
import { cn, formatShortDate } from '../../utils/format';
import { getErrorMessage } from '../../services/api';

export function AdminReviewsPage() {
  const reviews = useCatalogStore((s) => s.reviews);
  const products = useCatalogStore((s) => s.products);
  const updateReviewStatus = useCatalogStore((s) => s.updateReviewStatus);
  const deleteReview = useCatalogStore((s) => s.deleteReview);
  const pushToast = useShopStore((s) => s.pushToast);

  const [filter, setFilter] = useState<'all' | ReviewStatus>('all');

  const filtered = reviews.filter((r) => (filter === 'all' ? true : r.status === filter));
  const getProductTitle = (rev: (typeof reviews)[number]) =>
    rev.productTitle || products.find((p) => p.id === rev.productId)?.title || 'Product';
  const countFor = (st: 'all' | ReviewStatus) =>
    st === 'all' ? reviews.length : reviews.filter((r) => r.status === st).length;

  return (
    <div className="space-y-6 text-neutral-800">
      <div>
        <h1 className="font-display text-2xl font-semibold">Reviews Moderation</h1>
        <p className="mt-1 max-w-2xl text-sm text-neutral-500">
          Approve, reject, or delete customer product reviews. Approved reviews display on storefront product pages.
        </p>
      </div>

      <div className="flex w-fit max-w-full flex-wrap gap-1 rounded-lg bg-neutral-100 p-1 text-xs">
        {(['all', 'pending', 'approved', 'hidden'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            aria-pressed={filter === st}
            className={cn(
              'flex items-center gap-2 rounded-md px-3 py-1.5 capitalize transition-colors',
              filter === st ? 'bg-white font-medium shadow-sm' : 'text-neutral-500 hover:text-neutral-800'
            )}
          >
            {st === 'hidden' ? 'Rejected' : st}
            <span className="tabular-nums text-neutral-400">{countFor(st)}</span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 py-14 text-center text-sm text-neutral-500">
          No reviews in this queue.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rev) => (
            <article key={rev.id} className="rounded-xl border border-neutral-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex gap-0.5" role="img" aria-label={`Rating ${rev.rating} out of 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={cn(
                          'h-4 w-4',
                          n <= rev.rating ? 'fill-neutral-700 text-neutral-700' : 'text-neutral-300'
                        )}
                      />
                    ))}
                  </div>
                  {rev.verifiedPurchase && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600">
                      <BadgeCheck className="h-3 w-3" />
                      Verified Purchase
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-400">{formatShortDate(rev.createdAt)}</p>
              </div>

              <h2 className="mt-3 text-sm font-semibold">{rev.title}</h2>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-neutral-600">{rev.comment}</p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-3">
                <p className="text-xs text-neutral-500">
                  <span className="font-medium text-neutral-700">{rev.customerName}</span> on {getProductTitle(rev)}
                </p>
                <div className="flex items-center gap-2">
                  <select
                    value={rev.status}
                    aria-label="Review status"
                    onChange={async (e) => {
                      try {
                        await updateReviewStatus(rev.id, e.target.value as ReviewStatus);
                        pushToast('Review status updated.', 'olive');
                      } catch (err) {
                        pushToast(getErrorMessage(err, 'Failed to update review.'), 'error');
                      }
                    }}
                    className="h-9 rounded-md border border-neutral-200 bg-white px-3 text-xs font-medium outline-none focus:border-neutral-400 focus:ring-2 focus:ring-neutral-200"
                  >
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="hidden">Rejected</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteReview(rev.id);
                        pushToast('Review deleted.');
                      } catch (err) {
                        pushToast(getErrorMessage(err, 'Failed to delete review.'), 'error');
                      }
                    }}
                    aria-label="Delete review"
                    className="flex h-9 w-9 items-center justify-center rounded-md border border-neutral-200 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}