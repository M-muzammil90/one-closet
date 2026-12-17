import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useShopStore } from '../../store/useShopStore';
import type { ReviewStatus } from '../../types';
import { formatShortDate } from '../../utils/format';

export function AdminReviewsPage() {
  const reviews = useCatalogStore((s) => s.reviews);
  const products = useCatalogStore((s) => s.products);
  const updateReviewStatus = useCatalogStore((s) => s.updateReviewStatus);
  const deleteReview = useCatalogStore((s) => s.deleteReview);
  const pushToast = useShopStore((s) => s.pushToast);

  const [filter, setFilter] = useState<'all' | ReviewStatus>('all');

  const filtered = reviews.filter((r) => (filter === 'all' ? true : r.status === filter));
  const getProductTitle = (id: string) => products.find((p) => p.id === id)?.title ?? 'Unknown product';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-[#171717]">Reviews Moderation</h1>
        <p className="mt-1 text-sm text-[#666663]">
          Sample moderation queue ready for future backend integration. Demonstration entries are
          not displayed as live verified ratings on storefront product cards.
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
        <div className="border border-[#E8E8E5] py-12 text-center text-sm text-[#666663]">
          No sample reviews in this queue.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rev) => (
            <div key={rev.id} className="border border-[#E8E8E5] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#666663]">
                    {getProductTitle(rev.productId)} · {rev.customerName} ·{' '}
                    {formatShortDate(rev.createdAt)} · Rating {rev.rating}/5 ·{' '}
                    <span className="text-[#626B55]">Sample demo record</span>
                  </p>
                  <h2 className="mt-1 text-sm font-medium text-[#171717]">{rev.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#444441]">{rev.comment}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={rev.status}
                    onChange={(e) => {
                      updateReviewStatus(rev.id, e.target.value as ReviewStatus);
                      pushToast('Review status updated.');
                    }}
                    className="border border-[#E8E8E5] bg-white px-2.5 py-1.5 text-xs capitalize"
                  >
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="hidden">Hidden</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      deleteReview(rev.id);
                      pushToast('Sample review removed.');
                    }}
                    aria-label="Delete review"
                    className="flex h-8 w-8 items-center justify-center border border-[#E8E8E5] text-[#8B2E2E] hover:border-[#8B2E2E]"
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
