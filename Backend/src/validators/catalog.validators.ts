import { z } from 'zod';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');
const boolStr = z.enum(['true','false']).optional();
const pageQuery = z.object({ page: z.coerce.number().int().min(1).optional(), limit: z.coerce.number().int().min(1).max(200).optional() }).strict();

export const idParamSchema = z.object({ params: z.object({ id: objectId }).strict(), query: z.object({}).passthrough().optional(), body: z.any().optional() });
export const slugParamSchema = z.object({ params: z.object({ slug: z.string().trim().min(1).max(120) }).strict(), query: z.object({}).passthrough().optional(), body: z.any().optional() });

export const productListQuerySchema = z.object({
  params: z.object({}).optional(),
  body: z.any().optional(),
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
    admin: boolStr,
    includeAll: boolStr,
    status: z.enum(['active','draft','archived','all']).optional(),
    department: z.enum(['men','women','unisex','all']).optional(),
    category: z.string().trim().max(120).optional(),
    subcategory: z.string().trim().max(120).optional(),
    featured: boolStr,
    newArrival: boolStr,
    search: z.string().trim().max(120).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    sort: z.enum(['newest','price_asc','price_desc','featured','order']).optional(),
  }).strict(),
});

const imageSchema = z.object({ url: z.string().url().max(1000), alt: z.string().max(160).optional().default(''), publicId: z.string().max(300).optional().default(''), preset: z.string().max(60).optional().default(''), tone: z.string().max(60).optional().default('') }).strict();
const variantSchema = z.object({
  _id: z.string().optional(),
  size: z.string().trim().min(1).max(40),
  color: z.string().trim().min(1).max(60),
  colorHex: z.string().trim().max(20).optional().default(''),
  sku: z.string().trim().min(1).max(80),
  stock: z.coerce.number().int().min(0).default(0),
  reservedStock: z.coerce.number().int().min(0).optional().default(0),
  price: z.coerce.number().min(0).nullable().optional(),
  salePrice: z.coerce.number().min(0).nullable().optional(),
  images: z.array(imageSchema).max(10).optional().default([]),
  active: z.boolean().optional().default(true),
}).strict();

const productBase = z.object({
  title: z.string().trim().min(2).max(180),
  slug: z.string().trim().max(180).optional(),
  description: z.string().max(10000).optional().default(''),
  shortDescription: z.string().max(300).optional().default(''),
  details: z.array(z.string().max(500)).max(40).optional().default([]),
  care: z.array(z.string().max(500)).max(40).optional().default([]),
  fabric: z.string().max(120).optional().default(''),
  materialComposition: z.string().max(300).optional().default(''),
  fit: z.string().max(120).optional().default(''),
  productType: z.string().max(120).optional().default(''),
  sku: z.string().max(120).optional().default(''),
  category: objectId,
  subcategory: objectId.nullable().optional(),
  department: z.enum(['men','women','unisex']).optional().default('unisex'),
  price: z.coerce.number().min(0),
  compareAtPrice: z.coerce.number().min(0).nullable().optional(),
  salePrice: z.coerce.number().min(0).nullable().optional(),
  discountType: z.enum(['percentage','fixed']).nullable().optional(),
  discountValue: z.coerce.number().min(0).nullable().optional(),
  discountStartAt: z.string().datetime().nullable().optional().or(z.literal('').transform(()=>null)).or(z.null()),
  discountEndAt: z.string().datetime().nullable().optional().or(z.literal('').transform(()=>null)).or(z.null()),
  discountActive: z.boolean().optional(),
  images: z.array(imageSchema).max(20).optional().default([]),
  variants: z.array(variantSchema).max(200).optional().default([]),
  colors: z.array(z.object({ name: z.string().trim().min(1).max(60), hex: z.string().max(20).optional().default('#111111'), slug: z.string().max(80).optional(), imageIndex: z.coerce.number().int().min(0).optional().default(0), tone: z.string().max(40).optional().default('') }).strict()).max(50).optional().default([]),
  sizes: z.array(z.string().trim().min(1).max(40)).max(50).optional().default([]),
  tags: z.array(z.string().trim().min(1).max(60)).max(50).optional().default([]),
  status: z.enum(['active','draft','archived']).optional().default('draft'),
  featured: z.boolean().optional().default(false),
  newArrival: z.boolean().optional().default(false),
  displayOrder: z.coerce.number().int().optional().default(0),
  inventoryStock: z.coerce.number().int().min(0).nullable().optional(),
  lowStockThreshold: z.coerce.number().int().min(0).optional(),
  seo: z.object({ title: z.string().max(160).optional().default(''), description: z.string().max(300).optional().default('') }).strict().optional().default({ title: '', description: '' }),
}).strict();

export const createProductSchema = z.object({ body: productBase, params: z.object({}).optional(), query: z.object({}).optional() });
export const updateProductSchema = z.object({ params: z.object({ id: objectId }).strict(), body: productBase.partial().refine((v)=>Object.keys(v).length>0,{message:'At least one field is required'}), query: z.object({}).optional() });
export const updateVariantStockSchema = z.object({ params: z.object({ id: objectId, variantId: z.string().trim().min(1).max(80) }).strict(), body: z.object({ stock: z.coerce.number().int().min(0), reason: z.string().max(300).optional() }).strict(), query: z.object({}).optional() });
export const updateProductInventoryStockSchema = z.object({
  params: z.object({ id: objectId }).strict(),
  body: z.object({ stock: z.coerce.number().int().min(0), reason: z.string().max(500).optional() }).strict(),
  query: z.object({}).optional(),
});
