import { z } from 'zod';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');

export const listQuerySchema = z.object({ body: z.any().optional(), params: z.object({}).optional(), query: z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  status: z.string().max(60).optional(),
  q: z.string().trim().max(120).optional(),
}).passthrough() });

export const orderTrackSchema = z.object({ body: z.any().optional(), params: z.object({}).optional(), query: z.object({
  orderNumber: z.string().trim().min(3).max(60),
  phone: z.string().trim().min(5).max(30),
}).strict() });

export const orderIdParamSchema = z.object({ params: z.object({ id: objectId }).strict(), body: z.any().optional(), query: z.object({}).passthrough().optional() });

export const adminUpdateOrderStatusSchema = z.object({
  params: z.object({ id: objectId }).strict(),
  body: z.object({
    status: z.enum(['order_placed','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled']),
    note: z.string().max(500).optional(),
    courierName: z.string().max(120).optional(),
    trackingNumber: z.string().max(120).optional(),
  }).strict(),
  query: z.object({}).optional(),
});

export const cartItemAddSchema = z.object({
  body: z.object({
    productId: objectId,
    variantId: z.string().max(120).optional().nullable(),
    color: z.string().max(80).optional(),
    size: z.string().max(80).optional(),
    quantity: z.coerce.number().int().min(1).max(20).default(1),
  }).strict(),
  params: z.object({}).optional(), query: z.object({}).optional(),
});

export const cartItemUpdateSchema = z.object({
  params: z.object({ id: objectId }).strict(),
  body: z.object({ quantity: z.coerce.number().int().min(0).max(20) }).strict(),
  query: z.object({}).optional(),
});

export const wishlistParamSchema = z.object({ params: z.object({ productId: objectId }).strict(), body: z.any().optional(), query: z.object({}).optional() });
export const emptySchema = z.object({ body: z.object({}).passthrough().optional(), params: z.object({}).optional(), query: z.object({}).passthrough().optional() });
