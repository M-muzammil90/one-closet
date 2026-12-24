import { z } from 'zod';
const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');

export const categoryListSchema = z.object({ body: z.any().optional(), params: z.object({}).optional(), query: z.object({
  active: z.enum(['true','false']).optional(),
  department: z.enum(['men','women','unisex']).optional(),
  showInNavigation: z.enum(['true','false']).optional(),
  showOnHomepage: z.enum(['true','false']).optional(),
  parentCategory: objectId.optional(),
  root: z.enum(['true','false']).optional(),
}).strict() });

const categoryBase = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().max(140).optional(),
  description: z.string().max(2000).optional().default(''),
  image: z.string().url().max(1000).optional().or(z.literal('')).default(''),
  imagePublicId: z.string().max(300).optional().default(''),
  imagePreset: z.enum(['center', 'top', 'bottom', 'left', 'right', 'upper-body', 'lower-body', 'hero-left-space', 'hero-woman', 'hero-man', 'brand-left', 'brand-center', 'brand-right', 'detail-chest', 'detail-waist']).optional().default('center'),
  parentCategory: objectId.nullable().optional(),
  department: z.enum(['men','women','unisex']).optional().default('unisex'),
  active: z.boolean().optional().default(true),
  archived: z.boolean().optional(),
  showInNavigation: z.boolean().optional().default(true),
  showOnHomepage: z.boolean().optional().default(false),
  displayOrder: z.coerce.number().int().optional().default(0),
}).strict();

export const categoryCreateSchema = z.object({ body: categoryBase, params: z.object({}).optional(), query: z.object({}).optional() });
export const categoryUpdateSchema = z.object({ params: z.object({ id: objectId }).strict(), body: categoryBase.partial().refine(v=>Object.keys(v).length>0,{message:'At least one field is required'}), query: z.object({}).optional() });
export const categorySlugSchema = z.object({ params: z.object({ slug: z.string().trim().min(1).max(140) }).strict(), body: z.any().optional(), query: z.object({}).optional() });

export const colorCreateSchema = z.object({ body: z.object({
  name: z.string().trim().min(1).max(60),
  slug: z.string().trim().max(80).optional(),
  hex: z.string().trim().min(4).max(20),
  swatchImage: z.string().url().max(1000).optional().or(z.literal('')).default(''),
  swatchImagePublicId: z.string().max(300).optional().default(''),
  active: z.boolean().optional().default(true),
  displayOrder: z.coerce.number().int().optional().default(0),
}).strict(), params: z.object({}).optional(), query: z.object({}).optional() });
export const colorUpdateSchema = z.object({ params: z.object({ id: objectId }).strict(), body: colorCreateSchema.shape.body.partial().refine(v=>Object.keys(v).length>0,{message:'At least one field is required'}), query: z.object({}).optional() });
export const colorListSchema = z.object({ body: z.any().optional(), params: z.object({}).optional(), query: z.object({ active: z.enum(['true','false']).optional() }).strict() });

export const themePutSchema = z.object({ body: z.object({ theme: z.record(z.string(), z.string().max(60)).optional() }).passthrough(), params: z.object({}).optional(), query: z.object({}).optional() });

const sizeGuideBase = z.object({
  title: z.string().trim().min(1).max(160),
  categorySlug: z.string().trim().max(120).optional().default(''),
  fitNote: z.string().max(1000).optional().default(''),
  columns: z.array(z.object({
    key: z.string().trim().min(1).max(60),
    label: z.string().trim().min(1).max(100),
  }).strict()).max(30).optional().default([]),
  rows: z.array(z.object({
    size: z.string().trim().min(1).max(40),
    measurements: z.record(z.string().max(60), z.coerce.number().finite().min(0)),
  }).strict()).max(50).optional().default([]),
}).strict();

export const sizeGuideCreateSchema = z.object({
  body: sizeGuideBase,
  params: z.object({}).optional(),
  query: z.object({}).optional(),
});
export const sizeGuideUpdateSchema = z.object({
  params: z.object({ id: objectId }).strict(),
  body: sizeGuideBase.partial().refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required',
  }),
  query: z.object({}).optional(),
});

