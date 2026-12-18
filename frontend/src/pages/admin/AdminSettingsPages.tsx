import { useEffect, useState } from 'react';
import { useCmsStore } from '../../store/useCmsStore';
import { useShopStore } from '../../store/useShopStore';
import { getErrorMessage } from '../../services/api';

export function AdminSettingsPage() {
  const settings = useCmsStore((s) => s.settings);
  const updateSettings = useCmsStore((s) => s.updateSettings);
  const pushToast = useShopStore((s) => s.pushToast);

  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await updateSettings(draft);
      pushToast('Website settings saved to MongoDB.', 'olive');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Could not save settings.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-[#171717]">Website Settings</h1>
        <p className="mt-1 text-sm text-[#666663]">
          Configure ZEVRANO branding, announcement bar, currency, and shipping thresholds stored in MongoDB Atlas.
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
                placeholder="@zevrano.official"
                className="mz-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">TikTok Handle</label>
              <input
                value={draft.tiktokHandle}
                onChange={(e) => setDraft({ ...draft, tiktokHandle: e.target.value })}
                placeholder="@zevrano.studio"
                className="mz-input"
              />
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setDraft(settings)}
            className="h-10 border border-[#E8E8E5] px-4 text-xs font-medium text-[#171717] hover:border-[#171717]"
          >
            Discard Unsaved Changes
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-10 bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#343B2E] disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function AdminProfilePage() {
  const user = useShopStore((s) => s.user);
  const updateDemoProfile = useShopStore((s) => s.updateDemoProfile);
  const profile = useCmsStore((s) => s.adminProfile);
  const updateAdminProfile = useCmsStore((s) => s.updateAdminProfile);
  const pushToast = useShopStore((s) => s.pushToast);

  const [name, setName] = useState(user?.name || profile.name);
  const [phone, setPhone] = useState(user?.phone || '');
  const [threshold, setThreshold] = useState(profile.lowStockThreshold);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const ok = await updateDemoProfile({ name, phone });
      updateAdminProfile({
        name,
        email: user?.email || profile.email,
        lowStockThreshold: threshold,
      });
      if (ok) pushToast('Admin profile updated.', 'olive');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-medium text-[#171717]">Admin Profile</h1>
        <p className="mt-1 text-sm text-[#666663]">
          Manage your authenticated administrator account and dashboard threshold preferences.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4 border border-[#E8E8E5] p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">Display Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mz-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Role</label>
            <input
              value={user?.role || 'admin'}
              disabled
              className="mz-input bg-[#F5F5F2] uppercase text-[#666663]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Email</label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="mz-input bg-[#F5F5F2] text-[#666663]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mz-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Low Stock Alert Threshold</label>
            <input
              type="number"
              min={1}
              max={50}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value) || 4)}
              className="mz-input tabular-nums"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="h-10 bg-[#171717] px-6 text-xs font-medium text-white hover:bg-[#343B2E] disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
export const AdminFooterSettingsPage = AdminSettingsPage;
export const AdminProfileSettingsPage = AdminProfilePage;
