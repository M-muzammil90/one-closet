/**
 * ZEVRANO Safe Schema/Data Normalization Migration Script
 *
 * USAGE:
 *   Dry-run (default, read-only):
 *     npx tsx src/scripts/migrate.ts
 *
 *   Apply writes (non-production DB only unless --allow-production is passed):
 *     npx tsx src/scripts/migrate.ts --apply --confirm=MIGRATE
 *
 * ROLLBACK GUIDANCE:
 *   1. Always take a MongoDB Atlas snapshot or `mongodump` before running with --apply.
 *   2. Every operation below is idempotent and additive/normalizing (no fields or documents are deleted).
 *   3. To revert, restore the pre-migration snapshot via Atlas Restore or `mongorestore`.
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { CmsSettings } from '../models/CmsSettings.js';

const args = new Set(process.argv.slice(2));
const shouldApply = args.has('--apply') && args.has('--confirm=MIGRATE');
const allowProd = args.has('--allow-production');
const isDryRun = !shouldApply;

const uri = process.env.MONGODB_URI_MIGRATE || process.env.MONGODB_URI_TEST || '';
if (!uri) {
  console.error('[migrate] Refusing to start: set MONGODB_URI_MIGRATE or MONGODB_URI_TEST explicitly. Production MONGODB_URI is never used automatically.');
  process.exit(1);
}

const looksLikeProd = /mongodb\+srv|production|prod/i.test(uri) && !/test|local|staging/i.test(uri);
if (looksLikeProd && !allowProd) {
  console.error('[migrate] Refusing to connect to a production-looking URI without --allow-production.');
  process.exit(1);
}

async function run() {
  console.log(`[migrate] Mode: ${isDryRun ? 'DRY-RUN (no writes)' : 'APPLY (writes enabled)'}`);
  await mongoose.connect(uri);

  const summary: Array<{ task: string; affected: number; status: string; error?: string }> = [];

  // 1. Normalize User.normalizedEmail (idempotent backfill)
  try {
    const users = await User.find({
      $or: [{ normalizedEmail: { $exists: false } }, { normalizedEmail: '' }, { normalizedEmail: null }],
      email: { $exists: true, $ne: '' },
    }).select('_id email');
    if (shouldApply) {
      for (const u of users) {
        const norm = String(u.email || '').trim().toLowerCase();
        if (norm) await User.updateOne({ _id: u._id }, { $set: { normalizedEmail: norm } });
      }
    }
    summary.push({ task: 'users.normalizedEmail backfill', affected: users.length, status: isDryRun ? 'would-update' : 'updated' });
  } catch (err) {
    summary.push({ task: 'users.normalizedEmail backfill', affected: 0, status: 'error', error: (err as Error).message });
  }

  // 2. Ensure CmsSettings main document exists
  try {
    const exists = await CmsSettings.findOne({ key: 'main' }).select('_id');
    const affected = exists ? 0 : 1;
    if (shouldApply && !exists) {
      await CmsSettings.create({ key: 'main' });
    }
    summary.push({ task: 'cmsSettings.main existence', affected, status: isDryRun ? 'would-create' : affected ? 'created' : 'ok' });
  } catch (err) {
    summary.push({ task: 'cmsSettings.main existence', affected: 0, status: 'error', error: (err as Error).message });
  }

  // 3. Normalize Product variant missing `active` boolean or negative `stock`
  try {
    const products = await Product.find({
      variants: { $elemMatch: { $or: [{ active: { $exists: false } }, { stock: { $lt: 0 } }] } },
    }).select('_id variants');
    if (shouldApply) {
      for (const prod of products) {
        let changed = false;
        for (const v of prod.variants as any[]) {
          if (v.active === undefined) { v.active = true; changed = true; }
          if (Number(v.stock) < 0) { v.stock = 0; changed = true; }
        }
        if (changed) await prod.save();
      }
    }
    summary.push({ task: 'products.variants active/non-negative stock', affected: products.length, status: isDryRun ? 'would-update' : 'updated' });
  } catch (err) {
    summary.push({ task: 'products.variants active/non-negative stock', affected: 0, status: 'error', error: (err as Error).message });
  }

  console.table(summary);
  if (isDryRun) {
    console.log('[migrate] Dry-run complete. Re-run with --apply --confirm=MIGRATE to apply changes.');
  } else {
    console.log('[migrate] Migration complete. Rollback: restore pre-migration snapshot if needed.');
  }

  await mongoose.disconnect();
  const hasErrors = summary.some((s) => s.status === 'error');
  process.exit(hasErrors ? 1 : 0);
}

run().catch(async (err) => {
  console.error('[migrate] Fatal error:', err?.message || err);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
