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
