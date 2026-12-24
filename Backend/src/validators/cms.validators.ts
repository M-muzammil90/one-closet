import { z } from 'zod';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');

const bannerSchema = z.object({
  name: z.string().max(120).optional(),
  title: z.string().max(200).optional(),
  desktopImage: z.string().url().max(1000).optional().or(z.literal('')),
  mobileImage: z.string().url().max(1000).optional().or(z.literal('')),
  desktopImagePublicId: z.string().max(300).optional(),
  mobileImagePublicId: z.string().max(300).optional(),
  heading: z.string().max(200).optional(),
  subtitle: z.string().max(300).optional(),
  description: z.string().max(1000).optional(),
  buttonText: z.string().max(80).optional(),
  buttonLink: z.string().max(500).optional(),
  secondaryButtonText: z.string().max(80).optional(),
  secondaryButtonLink: z.string().max(500).optional(),
  textAlignment: z.enum(['left','center','right']).optional(),
  imagePosition: z.string().max(40).optional(),
  overlayStrength: z.coerce.number().min(0).max(100).optional(),
  textTheme: z.enum(['light','dark']).optional(),
  location: z.string().max(80).optional(),
  categorySlug: z.string().max(120).optional(),
  displayOrder: z.coerce.number().int().optional(),
  active: z.boolean().optional(),
  visible: z.boolean().optional(),
}).strict();

const normalizeBannerVisibility = (value: Record<string, unknown>) => {
  const { visible, ...fields } = value;
  return visible === undefined ? fields : { ...fields, active: visible };
};

export const bannerCreateSchema = z.object({
  body: bannerSchema
    .refine((value) => Boolean(value.name?.trim() || value.title?.trim()), {
      message: 'Banner name or title is required.',
      path: ['name'],
    })
    .transform((value) => {
      const normalized = normalizeBannerVisibility(value);
      return {
        ...normalized,
        name: String(normalized.name || normalized.title || '').trim(),
      };
    }),
  params: z.object({}).optional(),
  query: z.object({}).optional(),
});
export const bannerUpdateSchema = z.object({
  params: z.object({ id: objectId }).strict(),
  body: bannerSchema
    .refine(v=>Object.keys(v).length>0,{message:'At least one field is required'})
    .transform(normalizeBannerVisibility),
  query: z.object({}).optional(),
});
export const bannerListSchema = z.object({ body: z.any().optional(), params: z.object({}).optional(), query: z.object({ location: z.string().max(80).optional(), active: z.enum(['true','false']).optional(), all: z.enum(['true','false']).optional() }).strict() });
export const homepageListSchema = z.object({ body: z.any().optional(), params: z.object({}).optional(), query: z.object({ all: z.enum(['true', 'false']).optional() }).strict() });

export const homepagePutSchema = z.object({
  body: z.object({ sections: z.array(z.object({
    key: z.string().max(120).optional(),
    id: z.string().max(120).optional(),
    type: z.string().trim().min(1).max(120),
    label: z.string().max(200).optional().default(''),
    visible: z.boolean().optional().default(true),
    order: z.coerce.number().int().optional(),
    content: z.any().optional(),
  }).passthrough()).max(100) }).strict(),
  params: z.object({}).optional(), query: z.object({}).optional(),
});

export const settingsPutSchema = z.object({ body: z.record(z.string(), z.any()).refine(v=>Object.keys(v).length>0,{message:'At least one field is required'}), params: z.object({}).optional(), query: z.object({}).optional() });
export const navFooterPutSchema = z.object({ body: z.object({ items: z.array(z.any()).max(200) }).strict(), params: z.object({}).optional(), query: z.object({}).optional() });

