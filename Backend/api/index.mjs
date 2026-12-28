import app from '../dist/app.js';
import { connectDb } from '../dist/config/db.js';
import { verifyMailer } from '../dist/config/mailer.js';

// Non-blocking, cached SMTP verification on cold start (and on warm requests via
// the cache). Never throws and never delays responses.
void verifyMailer().catch(() => false);

export default async function handler(req, res) {
  try {
    await connectDb();
  } catch (err) {
    console.error('[vercel] Database connection failed:', err?.message || err);
  }
  void verifyMailer().catch(() => false);
  return app(req, res);
}
