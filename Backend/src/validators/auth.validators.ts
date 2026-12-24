import { z } from 'zod';

const email = z.string().trim().email().max(200);
const password = z.string().min(8).max(128);
const name = z.string().trim().min(2).max(80);
const phone = z.string().trim().min(7).max(30).optional().or(z.literal(''));

export const registerSchema = z.object({ body: z.object({ name, email, phone, password }) });
export const loginSchema = z.object({ body: z.object({ email, password }) });
export const verifyEmailSchema = z.object({ body: z.object({ email, otp: z.string().trim().length(6) }) });
export const resendOtpSchema = z.object({ body: z.object({ email }) });
export const forgotPasswordSchema = z.object({ body: z.object({ email }) });
export const resetPasswordSchema = z.object({ body: z.object({ email, token: z.string().min(10), password }) });

const addressSchema = z.object({
  label: z.string().trim().max(40).optional().default('Default'),
  name: z.string().trim().max(120).optional().default(''),
  phone: z.string().trim().max(24).optional().default(''),
  line1: z.string().trim().min(3).max(300),
  line2: z.string().trim().max(300).optional().default(''),
  city: z.string().trim().min(2).max(120),
  state: z.string().trim().max(120).optional().default(''),
  postalCode: z.string().trim().max(40).optional().default(''),
  country: z.string().trim().max(80).optional().default('Pakistan'),
  isDefault: z.boolean().optional().default(false),
}).strict();

export const updateMeSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().min(7).max(30).optional().or(z.literal('')),
    addresses: z.array(addressSchema).max(5).optional(),
  }).strict().refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required',
  }),
  params: z.object({}).optional(),
  query: z.object({}).optional(),
});
