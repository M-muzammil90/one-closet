import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useShopStore } from '../../store/useShopStore';
import type { ReviewStatus } from '../../types';
import { formatShortDate } from '../../utils/format';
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-[#171717]">Reviews Moderation</h1>
        <p className="mt-1 text-sm text-[#666663]">
          Approve, reject, or delete customer product reviews. Approved reviews display on storefront product pages.
        </p>
      </div>

      <div className="flex gap-1 border border-[#E8E8E5] bg-[#F5F5F2] p-0.5 text-xs w-fit">
        {(['all', 'pending', 'approved', 'hidden'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-3 py-1.5 capitalize ${
              filter === st ? 'bg-white font-medium text-[#171717]' : 'text-[#666663]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E6E1] bg-white py-12 text-center text-sm text-[#666663] shadow-xs">
          No reviews in this queue.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rev) => (
            <div key={rev.id} className="rounded-2xl border border-[#E6E6E1] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#666663]">
                    {getProductTitle(rev)} · {rev.customerName} ·{' '}
                    {formatShortDate(rev.createdAt)} · Rating {rev.rating}/5
                    {rev.verifiedPurchase && (
                      <span className="ml-2 inline-block rounded bg-[#F1F4EE] px-1.5 py-0.5 text-[10px] font-medium text-[#343B2E]">
                        Verified Purchase
                      </span>
                    )}
                  </p>
                  <h2 className="mt-1 text-sm font-medium text-[#171717]">{rev.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#444441]">{rev.comment}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={rev.status}
                    onChange={async (e) => {
                      try {
                        await updateReviewStatus(rev.id, e.target.value as ReviewStatus);
                        pushToast('Review status updated.', 'olive');
                      } catch (err) {
                        pushToast(getErrorMessage(err, 'Failed to update review.'), 'error');
                      }
                    }}
                    className="rounded-full border border-[#E2E2DD] bg-[#FAFAF8] px-3.5 py-1.5 text-xs font-medium capitalize text-[#171717] focus:border-[#171717] focus:outline-none"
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
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E2DD] text-[#8B2E2E] transition-colors hover:border-[#8B2E2E] hover:bg-[#FDF5F5]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
