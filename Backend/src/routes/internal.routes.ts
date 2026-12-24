import { Router } from 'express';
import { ok } from '../utils/http.js';
import { isAuthorizedOutboxRequest, processEmailOutboxBatch } from '../services/emailOutbox.service.js';

const router = Router();

async function processOutbox(req: import('express').Request, res: import('express').Response) {
  res.setHeader('Cache-Control', 'no-store');
  if (!isAuthorizedOutboxRequest(req.header('authorization'))) {
    return res.status(401).json({ ok: false, error: { message: 'Unauthorized.' } });
  }
  return ok(res, await processEmailOutboxBatch(1));
}

// Vercel Cron invokes configured paths with GET. POST remains available for a
// manually operated scheduler using the same bearer-secret authorization.
router.get('/email-outbox', processOutbox);
router.post('/email-outbox', processOutbox);

export default router;
