import { useState } from 'react';
import { Modal } from '../../components/common/Modal';
import { INITIAL_SETTINGS } from '../../data/seed';
import { useCatalogStore } from '../../store/useCatalogStore';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';

export function AdminSettingsPage() {
  const settings = useCmsStore((s) => s.settings);
  const updateSettings = useCmsStore((s) => s.updateSettings);
  const resetCms = useCmsStore((s) => s.resetCms);
  const resetCatalog = useCatalogStore((s) => s.resetCatalog);
  const resetShop = useShopStore((s) => s.resetShop);
  const pushToast = useShopStore((s) => s.pushToast);

  const [draft, setDraft] = useState(settings);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(draft);
    pushToast('Website settings saved locally.', 'olive');
  };

  const handleResetAll = () => {
    resetCatalog();
    resetCms();
    resetShop();
    setDraft(INITIAL_SETTINGS);
    setConfirmReset(false);
    pushToast('All local demonstration data has been restored to defaults.');
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-[#171717]">Website Settings</h1>
        <p className="mt-1 text-sm text-[#666663]">
          Configure MUZAVE branding, announcement bar, currency, and shipping thresholds stored in
          local browser state.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <section className="border border-[#E8E8E5] p-5 space-y-4">
          <h2 className="font-display text-sm font-medium text-[#171717]">Brand &amp; Announcement</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Brand Wordmark</label>
              <input
                value={draft.brandName}
                onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Tagline</label>
              <input
                value={draft.tagline}
                onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                className="mz-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Announcement Bar Text</label>
              <input
                value={draft.announcementText}
                onChange={(e) => setDraft({ ...draft, announcementText: e.target.value })}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Announcement Link</label>
              <input
                value={draft.announcementLink}
                onChange={(e) => setDraft({ ...draft, announcementLink: e.target.value })}
                className="mz-input font-mono text-xs"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={draft.announcementEnabled}
                  onChange={(e) => setDraft({ ...draft, announcementEnabled: e.target.checked })}
                  className="accent-[#171717]"
                />
                Show announcement bar
              </label>
            </div>
          </div>
        </section>

        <section className="border border-[#E8E8E5] p-5 space-y-4">
          <h2 className="font-display text-sm font-medium text-[#171717]">Currency &amp; Shipping</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Currency Code</label>
              <input
                value={draft.currencyCode}
                onChange={(e) => setDraft({ ...draft, currencyCode: e.target.value })}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Currency Symbol</label>
              <input
                value={draft.currencySymbol}
                onChange={(e) => setDraft({ ...draft, currencySymbol: e.target.value })}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Free Shipping Threshold</label>
              <input
                type="number"
                min={0}
                value={draft.freeShippingThreshold}
                onChange={(e) =>
                  setDraft({ ...draft, freeShippingThreshold: Number(e.target.value) || 0 })
                }
                className="mz-input tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Flat Shipping Fee</label>
              <input
                type="number"
                min={0}
                value={draft.flatShippingFee}
                onChange={(e) =>
                  setDraft({ ...draft, flatShippingFee: Number(e.target.value) || 0 })
                }
                className="mz-input tabular-nums"
              />
            </div>
            <div className="sm:col-span-2 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={draft.codEnabled}
                  onChange={(e) => setDraft({ ...draft, codEnabled: e.target.checked })}
                  className="accent-[#171717]"
                />
                Enable Cash on Delivery (COD) at checkout
              </label>
            </div>
          </div>
        </section>

        <section className="border border-[#E8E8E5] p-5 space-y-4">
          <h2 className="font-display text-sm font-medium text-[#171717]">Contact &amp; Social Handles</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <input
                value={draft.contactEmail}
                onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Phone</label>
              <input
                value={draft.contactPhone}
                onChange={(e) => setDraft({ ...draft, contactPhone: e.target.value })}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Studio City</label>
              <input
                value={draft.studioCity}
                onChange={(e) => setDraft({ ...draft, studioCity: e.target.value })}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Support Hours</label>
              <input
                value={draft.supportHours}
                onChange={(e) => setDraft({ ...draft, supportHours: e.target.value })}
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Instagram Handle</label>
              <input
                value={draft.instagramHandle}
                onChange={(e) => setDraft({ ...draft, instagramHandle: e.target.value })}
                placeholder="@muzave.official"
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">TikTok Handle</label>
              <input
                value={draft.tiktokHandle}
                onChange={(e) => setDraft({ ...draft, tiktokHandle: e.target.value })}
                placeholder="@muzave.studio"
                className="mz-input"
              />
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="h-10 border border-[#E6C7C7] px-4 text-xs font-medium text-[#8B2E2E] hover:bg-[#FDF5F5]"
          >
            Reset All Demo Data
          </button>
          <button
            type="submit"
            className="h-10 bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#343B2E]"
          >
            Save Settings
          </button>
        </div>
      </form>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset Local Demo Data?"
        subtitle="This restores all default products, categories, banners, homepage sections, orders, and settings."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="h-9 border border-[#E8E8E5] px-4 text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleResetAll}
              className="h-9 bg-[#8B2E2E] px-4 text-xs font-medium text-white"
            >
              Reset Everything
            </button>
          </>
        }
      >
        <p className="text-sm text-[#444441]">
          Any custom products, categories, orders, or temporary edits saved in this browser will be
          cleared.
        </p>
      </Modal>
    </div>
  );
}

export function AdminProfilePage() {
  const profile = useCmsStore((s) => s.adminProfile);
  const updateAdminProfile = useCmsStore((s) => s.updateAdminProfile);
  const pushToast = useShopStore((s) => s.pushToast);

  const [draft, setDraft] = useState(profile);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateAdminProfile(draft);
    pushToast('Admin demo profile updated.', 'olive');
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-[#171717]">Admin Profile</h1>
        <p className="mt-1 text-sm text-[#666663]">
          Local administrator workspace preferences. No server-side authentication is active in this
          frontend prototype.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4 border border-[#E8E8E5] p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">Display Name</label>
            <input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="mz-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Role Label</label>
            <input
              value={draft.role}
              onChange={(e) => setDraft({ ...draft, role: e.target.value })}
              className="mz-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Email</label>
            <input
              type="email"
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              className="mz-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Location</label>
            <input
              value={draft.location}
              onChange={(e) => setDraft({ ...draft, location: e.target.value })}
              className="mz-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Low Stock Alert Threshold</label>
            <input
              type="number"
              min={1}
              max={50}
              value={draft.lowStockThreshold}
              onChange={(e) =>
                setDraft({ ...draft, lowStockThreshold: Number(e.target.value) || 4 })
              }
              className="mz-input tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-2 border-t border-[#E8E8E5] pt-4 text-xs">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={draft.notifyNewOrders}
              onChange={(e) => setDraft({ ...draft, notifyNewOrders: e.target.checked })}
              className="accent-[#171717]"
            />
            Show new demo order highlights in dashboard
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={draft.notifyLowStock}
              onChange={(e) => setDraft({ ...draft, notifyLowStock: e.target.checked })}
              className="accent-[#171717]"
            />
            Show low-stock variant reminders
          </label>
        </div>

        <button
          type="submit"
          className="h-10 bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#343B2E]"
        >
          Save Profile
        </button>
      </form>
    </div>
  );
}
