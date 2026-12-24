import { z } from 'zod';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');

const addressSchema = z.object({
  line1: z.string().trim().min(3).max(300),
  line2: z.string().trim().max(300).optional().default(''),
  city: z.string().trim().min(2).max(120),
  state: z.string().trim().max(120).optional().default(''),
  postalCode: z.string().trim().max(40).optional().default(''),
  country: z.string().trim().max(80).optional().default('Pakistan'),
}).strict();

export const createCheckoutIntentSchema = z.object({
  body: z.object({
    email: z.string().trim().email().max(200),
    customerName: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(7).max(30),
    address: addressSchema,
    notes: z.string().max(1000).optional().default(''),
    couponCode: z.string().trim().max(60).optional().default(''),
    acceptedPricingTotal: z.coerce.number().min(0).optional(),
    acceptPriceChange: z.boolean().optional(),
    cartToken: z.string().trim().min(6).max(200).optional(),
    items: z.array(z.object({
      productId: objectId,
      variantId: z.string().max(120).optional().nullable(),
      color: z.string().max(80).optional(),
      size: z.string().max(80).optional(),
      quantity: z.coerce.number().int().min(1).max(20),
    }).strict()).max(100).optional(),
  }).strict(),
  params: z.object({}).optional(), query: z.object({}).optional(),
});

export const sendCheckoutOtpSchema = z.object({
  body: z.object({
    intentId: objectId,
    checkoutToken: z.string().trim().min(10).max(200),
    email: z.string().trim().email().max(200),
  }).strict(),
  params: z.object({}).optional(), query: z.object({}).optional(),
});

export const verifyCheckoutOtpSchema = z.object({
  body: z.object({
    intentId: objectId,
    checkoutToken: z.string().trim().min(10).max(200),
    email: z.string().trim().email().max(200),
    otp: z.string().trim().length(6),
    acceptPriceChange: z.boolean().optional(),
    cartToken: z.string().trim().min(6).max(200).optional(),
  }).strict(),
  params: z.object({}).optional(), query: z.object({}).optional(),
});

export const checkoutStatusSchema = z.object({
  params: z.object({ intentId: objectId }).strict(),
  query: z.object({ token: z.string().trim().min(10).max(200) }).strict(),
  body: z.any().optional(),
});

export const couponValidateSchema = z.object({
  body: z.object({ code: z.string().trim().min(1).max(60), subtotal: z.coerce.number().min(0) }).strict(),
  params: z.object({}).optional(), query: z.object({}).optional(),
});

export const couponCreateSchema = z.object({
  body: z.object({
    code: z.string().trim().min(3).max(30),
    description: z.string().max(200).optional().default(''),
    discountType: z.enum(['percentage','fixed']),
    discountValue: z.coerce.number().min(0),
    minimumOrder: z.coerce.number().min(0).optional().default(0),
    maximumDiscount: z.coerce.number().min(0).nullable().optional(),
    usageLimit: z.coerce.number().int().min(0).optional().default(0),
    perUserUsageLimit: z.coerce.number().int().min(0).optional().default(0),
    startDate: z.string().datetime({ offset: true }).nullable().optional(),
    expiryDate: z.string().datetime({ offset: true }).nullable().optional(),
    active: z.boolean().optional().default(true),
  }).strict(),
  params: z.object({}).optional(), query: z.object({}).optional(),
});

export const couponUpdateSchema = z.object({
  params: z.object({ id: objectId }).strict(),
  body: couponCreateSchema.shape.body.partial().refine(v=>Object.keys(v).length>0,{message:'At least one field is required'}),
  query: z.object({}).optional(),
});

export const contactSchema = z.object({
  body: z.object({ name: z.string().trim().min(2).max(120), email: z.string().trim().email().max(200), subject: z.string().trim().max(200).optional().default(''), message: z.string().trim().min(5).max(4000) }).strict(),
  params: z.object({}).optional(), query: z.object({}).optional(),
});

export const reviewCreateSchema = z.object({
  body: z.object({ productId: objectId, rating: z.coerce.number().int().min(1).max(5), title: z.string().trim().max(140).optional().default(''), comment: z.string().trim().min(5).max(1000) }).strict(),
  params: z.object({}).optional(), query: z.object({}).optional(),
});
export const reviewStatusSchema = z.object({
  params: z.object({ id: objectId }).strict(),
  body: z.object({ status: z.enum(['pending','approved','rejected']) }).strict(),
  query: z.object({}).optional(),
});

