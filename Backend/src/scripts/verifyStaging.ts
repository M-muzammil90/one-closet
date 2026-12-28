/**
 * ZAVRENO Safe Staging Verification Script
 *
 * Verifies external services in an isolated staging environment WITHOUT touching production data:
 *   1. MongoDB Atlas replica-set transaction support (session.withTransaction)
 *   2. Cloudinary upload + deletion lifecycle (1x1 transparent PNG)
 *   3. Nodemailer SMTP transporter verification (and optional test email if STAGING_TEST_EMAIL is set)
 *
 * USAGE:
 *   MONGODB_URI_STAGING="mongodb+srv://..." npx tsx src/scripts/verifyStaging.ts
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { cloudinary, cloudinaryConfigured } from '../config/cloudinary.js';
import { isMailConfigured, sendMail, verifyMailer } from '../config/mailer.js';

// 1x1 transparent PNG
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

async function checkMongoTransactions(stagingUri: string) {
  if (!stagingUri) {
    return { service: 'MongoDB Atlas Transactions', status: 'BLOCKED', detail: 'MONGODB_URI_STAGING is not set (refusing to use production MONGODB_URI).' };
  }
  if (process.env.MONGODB_URI && stagingUri === process.env.MONGODB_URI) {
    return { service: 'MongoDB Atlas Transactions', status: 'BLOCKED', detail: 'MONGODB_URI_STAGING matches production MONGODB_URI; use a separate staging database.' };
  }
  try {
    await mongoose.connect(stagingUri, { serverSelectionTimeoutMS: 10000 });
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await mongoose.connection.db!.admin().ping();
      });
      return { service: 'MongoDB Atlas Transactions', status: 'PASS', detail: 'Connected and replica-set transaction succeeded.' };
    } finally {
      await session.endSession();
      await mongoose.disconnect();
    }
  } catch (err) {
    try { await mongoose.disconnect(); } catch {}
    return { service: 'MongoDB Atlas Transactions', status: 'FAIL', detail: (err as Error).message };
  }
}

async function checkCloudinary() {
  if (!cloudinaryConfigured) {
    return { service: 'Cloudinary Upload & Delete', status: 'BLOCKED', detail: 'Cloudinary credentials are not configured.' };
  }
  let publicId = '';
  try {
    const uploaded = await new Promise<any>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'zevrano/staging-smoke', resource_type: 'image', timeout: 20000 },
        (err, res) => (err ? reject(err) : resolve(res))
      );
      stream.end(TINY_PNG);
    });
    publicId = String(uploaded?.public_id || '');
    if (!publicId) throw new Error('Upload succeeded without public_id');
    const del = await cloudinary.uploader.destroy(publicId);
    if (del?.result !== 'ok' && del?.result !== 'not found') {
      throw new Error(`Unexpected destroy result: ${del?.result}`);
    }
    return { service: 'Cloudinary Upload & Delete', status: 'PASS', detail: 'Uploaded and deleted 1x1 smoke asset cleanly.' };
  } catch (err: any) {
    if (publicId) {
      try { await cloudinary.uploader.destroy(publicId); } catch {}
    }
    return { service: 'Cloudinary Upload & Delete', status: 'FAIL', detail: err?.message || String(err) };
  }
}

async function checkMailer() {
  if (!isMailConfigured()) {
    return { service: 'Nodemailer SMTP', status: 'BLOCKED', detail: 'SMTP credentials are not configured.' };
  }
  try {
    const verified = await verifyMailer({ force: true });
    if (!verified) {
      return { service: 'Nodemailer SMTP', status: 'FAIL', detail: 'transporter.verify() failed; inspect the privacy-safe [mail] log entry (category and SMTP status code only, never credentials).' };
    }
    const target = process.env.STAGING_TEST_EMAIL || '';
    if (target) {
      await sendMail({
        to: target,
        subject: 'ZAVRENO staging email verification',
        html: '<p>ZAVRENO staging SMTP verification succeeded. This message was sent to a controlled staging recipient.</p>',
        text: 'ZAVRENO staging SMTP verification succeeded. This message was sent to a controlled staging recipient.',
        eventType: 'staging_smoke_test',
      });
      return { service: 'Nodemailer SMTP', status: 'PASS', detail: 'SMTP verified and test message accepted by SMTP (SMTP acceptance does not guarantee inbox placement).' };
    }
    return { service: 'Nodemailer SMTP', status: 'PASS', detail: 'SMTP transporter.verify() succeeded (set STAGING_TEST_EMAIL to one controlled inbox to test acceptance).' };
  } catch (err) {
    const code = typeof (err as { code?: unknown })?.code === 'string' ? (err as { code: string }).code : 'EMAIL_UNKNOWN';
    return { service: 'Nodemailer SMTP', status: 'FAIL', detail: `Mail check failed (${code}); see privacy-safe [mail] log entries for category and SMTP status.` };
  }
}

async function main() {
  const stagingUri = process.env.MONGODB_URI_STAGING || '';
  const results = [
    await checkMongoTransactions(stagingUri),
    await checkCloudinary(),
    await checkMailer(),
  ];
  console.table(results);
  const failed = results.some((r) => r.status === 'FAIL');
  const blocked = results.some((r) => r.status === 'BLOCKED');
  process.exit(failed ? 1 : blocked ? 2 : 0);
}

main().catch((err) => {
  console.error('[verifyStaging] Fatal error:', (err as Error).message);
  process.exit(1);
});
