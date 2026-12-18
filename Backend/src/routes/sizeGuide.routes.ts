import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { SizeGuide } from '../models/SizeGuide.js';
import { ok, p } from '../utils/http.js';
import { asObjectId } from '../utils/db.js';
const r = Router();
r.get('/', async (_req, res) => { const items = await SizeGuide.find().sort({ createdAt: -1 }); return ok(res, { items }); });
r.post('/', requireAuth, requireAdmin, async (req, res) => { const item = await SizeGuide.create(req.body); return ok(res, { item }, 201); });
r.patch('/:id', requireAuth, requireAdmin, async (req, res) => { const item = await SizeGuide.findByIdAndUpdate(asObjectId(p(req.params.id as any)), req.body, { new: true }); return ok(res, { item }); });
r.delete('/:id', requireAuth, requireAdmin, async (req, res) => { await SizeGuide.findByIdAndDelete(asObjectId(p(req.params.id as any))); return ok(res, { deleted: true }); });
export default r;

