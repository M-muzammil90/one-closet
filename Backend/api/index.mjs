import app from '../dist/app.js';
import { connectDb } from '../dist/config/db.js';

export default async function handler(req, res) {
  try {
    await connectDb();
  } catch (err) {
    console.error('[vercel] Database connection failed:', err?.message || err);
  }
  return app(req, res);
}
