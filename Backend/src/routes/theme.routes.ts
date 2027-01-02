import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { CmsSettings } from '../models/CmsSettings.js';
import { ok, AppError } from '../utils/http.js';
import { validate } from '../middleware/validate.js';
import { themePutSchema } from '../validators/catalog2.validators.js';

const r = Router();

const DEFAULT_THEME = {
  primary: '#171717',
  secondary: '#525252',
  accent: '#B89B5E',
  pageBackground: '#FFFFFF',
  sectionBackground: '#F7F7F5',
  textPrimary: '#171717',
  textSecondary: '#525252',
  border: '#E5E5E5',
  buttonBackground: '#171717',
  buttonText: '#FFFFFF',
  buttonHoverBackground: '#404040',
  buttonHoverText: '#FFFFFF',
  success: '#16A34A',
  warning: '#D97706',
  error: '#DC2626',
};

function isColor(v: string) {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(v)
    || /^rgb\((\s*\d+\s*,){2}\s*\d+\s*\)$/.test(v)
    || /^rgba\((\s*\d+\s*,){3}\s*(0|1|0?\.\d+)\s*\)$/.test(v)
    || /^hsl\(\s*\d+(\.\d+)?\s*,\s*\d+(\.\d+)?%\s*,\s*\d+(\.\d+)?%\s*\)$/.test(v);
}

function normalizeTheme(input: any) {
  const src = (input && typeof input === 'object') ? input : {};
  const out: Record<string, string> = { ...DEFAULT_THEME };
  for (const key of Object.keys(DEFAULT_THEME) as (keyof typeof DEFAULT_THEME)[]) {
    if (src[key] === undefined || src[key] === null || src[key] === '') continue;
    const val = String(src[key]).trim();
    if (!isColor(val)) throw new AppError(400, `Invalid color value for ${key}.`);
    out[key] = val;
  }
  return out;
}

r.get('/public', async (_req, res) => {
  const doc = await CmsSettings.findOne({ key: 'main' }).lean();
  const theme = normalizeTheme((doc as any)?.theme || {});
  return ok(res, { theme, defaults: DEFAULT_THEME });
});

r.get('/', requireAuth, requireAdmin, async (_req, res) => {
  const doc = await CmsSettings.findOne({ key: 'main' }).lean();
  const theme = normalizeTheme((doc as any)?.theme || {});
  return ok(res, { theme, defaults: DEFAULT_THEME });
});

r.put('/', requireAuth, requireAdmin, validate(themePutSchema), async (req, res) => {
  const theme = normalizeTheme(req.body?.theme ?? req.body ?? {});
  const doc = await CmsSettings.findOneAndUpdate(
    { key: 'main' },
    { $set: { key: 'main', theme } },
    { returnDocument: 'after', upsert: true, runValidators: true }
  );
  return ok(res, { theme: normalizeTheme((doc as any).theme), defaults: DEFAULT_THEME });
});

export default r;
