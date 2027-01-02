import { Router } from 'express';
import * as c from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { forgotPasswordSchema, loginSchema, registerSchema, resendOtpSchema, resetPasswordSchema, updateMeSchema, verifyEmailSchema } from '../validators/auth.validators.js';

const r = Router();
r.post('/register', validate(registerSchema), c.register);
r.post('/verify-email', validate(verifyEmailSchema), c.verifyEmail);
r.post('/resend-email-otp', validate(resendOtpSchema), c.resendEmailOtp);
r.post('/login', validate(loginSchema), c.login);
r.post('/logout', c.logout);
r.post('/refresh', c.refresh);
r.post('/activity', requireAuth, c.activity);
r.get('/me', requireAuth, c.me);
r.patch('/me', requireAuth, validate(updateMeSchema), c.updateMe);
r.post('/forgot-password', validate(forgotPasswordSchema), c.forgotPassword);
r.post('/reset-password', validate(resetPasswordSchema), c.resetPassword);
export default r;
