import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { ok } from '../utils/http.js';
import { User } from '../models/User.js';

const r = Router();
r.patch('/me', requireAuth, async (req: any, res) => {
  const allowed = ['name', 'phone'];
  const patch: any = {};
  for (const k of allowed) if (req.body[k] !== undefined) patch[k] = String(req.body[k]).slice(0, 120);
  // simple address upsert (single default address) for profile page compatibility
  if (req.body.address || req.body.city) {
    patch.addresses = [{ label: 'Default', name: patch.name || req.user?.name || '', phone: patch.phone || '', line1: String(req.body.address || '').slice(0, 300), city: String(req.body.city || '').slice(0, 120), country: 'Pakistan', isDefault: true }];
  }
  const user = await User.findByIdAndUpdate(req.user.id, { $set: patch }, { new: true }).select('-passwordHash');
  return ok(res, { user });
});
export default r;
