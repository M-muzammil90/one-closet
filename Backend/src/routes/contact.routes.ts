import { Router } from 'express';
import { ContactMessage } from '../models/ContactMessage.js';
import { ok, p } from '../utils/http.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { asObjectId } from '../utils/db.js';
import { validate } from '../middleware/validate.js';
import { contactSchema } from '../validators/commerce.validators.js';
import { sendContactSupportEmail } from '../services/email.service.js';
import { z } from 'zod';
const idSchema = z.object({ params: z.object({ id: z.string().regex(/^[a-fA-F0-9]{24}$/) }).strict(), body: z.object({ status: z.enum(['new','read','resolved']).optional() }).strict(), query: z.object({}).optional() });

const r = Router();
r.post('/', validate(contactSchema), async (req, res) => {
  const { name, email, subject, message } = req.body || {};
  if (!name || !email || !message) return res.status(400).json({ ok: false, error: { message: 'Name, email and message are required.' } });
  const item = await ContactMessage.create({ name: String(name).slice(0,120), email: String(email).slice(0,200), subject: String(subject||'').slice(0,200), message: String(message).slice(0,4000) });
  try {
    await sendContactSupportEmail({ name, email, subject, message, messageId: String(item._id) });
  } catch (err: any) {
    console.warn('[contact] Support notification email failed:', String(err?.code || err?.message || 'unknown'));
  }
  return ok(res, { item, message: 'Message received.' }, 201);
});
r.get('/', requireAuth, requireAdmin, async (_req, res) => {
  const items = await ContactMessage.find().sort({ createdAt: -1 }).limit(500);
  return ok(res, { items });
});
r.patch('/:id', requireAuth, requireAdmin, validate(idSchema), async (req, res) => {
  const item = await ContactMessage.findByIdAndUpdate(asObjectId(p(req.params.id as any)), { status: req.body.status }, { returnDocument: 'after' });
  return ok(res, { item });
});
export default r;

