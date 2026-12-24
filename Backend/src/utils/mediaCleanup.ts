import { cloudinary, cloudinaryConfigured } from '../config/cloudinary.js';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { Banner } from '../models/Banner.js';
import { Collection } from '../models/Collection.js';
import { Fabric } from '../models/Fabric.js';
import { CmsSettings } from '../models/CmsSettings.js';
import { Media } from '../models/Media.js';

export interface MediaAssetRef {
  url?: string | null;
  publicId?: string | null;
}

export interface MediaRefExclude {
  mediaId?: string;
  productId?: string;
  categoryId?: string;
  bannerId?: string;
  collectionId?: string;
  fabricId?: string;
  cmsSettingsKey?: string;
}

export async function findAssetReferences(
  asset: MediaAssetRef,
  exclude?: MediaRefExclude
): Promise<string[]> {
  const url = String(asset.url || '').trim();
  const pid = String(asset.publicId || '').trim();
  if (!url && !pid) return [];

  const orFor = (pairs: Array<[string, string]>) => {
    const clauses: Record<string, string>[] = [];
    for (const [field, val] of pairs) {
      if (val) clauses.push({ [field]: val });
    }
    return clauses;
  };

  const pClauses = orFor([
    ['images.url', url],
    ['images.publicId', pid],
    ['variants.images.url', url],
    ['variants.images.publicId', pid],
  ]);
  const cClauses = orFor([
    ['image', url],
    ['imagePublicId', pid],
  ]);
  const bClauses = orFor([
    ['imageDesktop', url],
    ['imageMobile', url],
    ['imageDesktopPublicId', pid],
    ['imageMobilePublicId', pid],
    ['desktopImage', url],
    ['mobileImage', url],
    ['desktopImagePublicId', pid],
    ['mobileImagePublicId', pid],
    ['image', url],
    ['imagePublicId', pid],
  ]);
  const colClauses = orFor([
    ['image', url],
    ['imagePublicId', pid],
  ]);
  const fClauses = orFor([
    ['image', url],
    ['imagePublicId', pid],
  ]);
  const cmsClauses = orFor([
    ['branding.logoUrl', url],
    ['branding.logoPublicId', pid],
    ['branding.faviconUrl', url],
    ['branding.faviconPublicId', pid],
    ['settings.fabricsBranding.image', url],
    ['settings.fabricsBranding.imagePublicId', pid],
  ]);

  const mediaClauses = orFor([['url', url], ['publicId', pid]]);
  const [pRef, cRef, bRef, colRef, fRef, cmsRef, mediaRef] = await Promise.all([
    pClauses.length
      ? Product.findOne({
          $or: pClauses,
          ...(exclude?.productId ? { _id: { $ne: exclude.productId } } : {}),
        }).select('_id').lean()
      : null,
    cClauses.length
      ? Category.findOne({
          $or: cClauses,
          ...(exclude?.categoryId ? { _id: { $ne: exclude.categoryId } } : {}),
        }).select('_id').lean()
      : null,
    bClauses.length
      ? Banner.findOne({
          $or: bClauses,
          ...(exclude?.bannerId ? { _id: { $ne: exclude.bannerId } } : {}),
        }).select('_id').lean()
      : null,
    colClauses.length
      ? Collection.findOne({
          $or: colClauses,
          ...(exclude?.collectionId ? { _id: { $ne: exclude.collectionId } } : {}),
        }).select('_id').lean()
      : null,
    fClauses.length
      ? Fabric.findOne({
          $or: fClauses,
          ...(exclude?.fabricId ? { _id: { $ne: exclude.fabricId } } : {}),
        }).select('_id').lean()
      : null,
    cmsClauses.length
      ? CmsSettings.findOne({
          $or: cmsClauses,
          ...(exclude?.cmsSettingsKey ? { key: { $ne: exclude.cmsSettingsKey } } : {}),
        }).select('_id').lean()
      : null,
    mediaClauses.length
      ? Media.findOne({
          $or: mediaClauses,
          ...(exclude?.mediaId ? { _id: { $ne: exclude.mediaId } } : {}),
        }).select('_id').lean()
      : null,
  ]);

  return [
    pRef && 'product',
    cRef && 'category',
    bRef && 'banner',
    colRef && 'collection',
    fRef && 'fabric',
    cmsRef && 'settings',
    mediaRef && 'media library',
  ].filter(Boolean) as string[];
}

export async function safeDeleteCloudinaryAssets(
  assets: MediaAssetRef[],
  exclude?: MediaRefExclude
): Promise<{ deleted: string[]; skippedInUse: string[]; failed: string[] }> {
  const deleted: string[] = [];
  const skippedInUse: string[] = [];
  const failed: string[] = [];
  const seen = new Set<string>();

  for (const asset of assets) {
    const pid = String(asset.publicId || '').trim();
    const url = String(asset.url || '').trim();
    if (!pid) continue;
    if (seen.has(pid)) continue;
    seen.add(pid);

    try {
      const refs = await findAssetReferences({ url, publicId: pid }, exclude);
      if (refs.length > 0) {
        skippedInUse.push(pid);
        continue;
      }
      if (!cloudinaryConfigured) continue;
      await cloudinary.uploader.destroy(pid);
      deleted.push(pid);
    } catch (err) {
      failed.push(pid);
      console.error('[cloudinary] safe delete failed', pid, (err as Error)?.message || err);
    }
  }

  return { deleted, skippedInUse, failed };
}
