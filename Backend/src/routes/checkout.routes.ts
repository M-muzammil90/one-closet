import { Router } from 'express';
import * as c from '../controllers/checkout.controller.js';
import { optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { checkoutStatusSchema, createCheckoutIntentSchema, sendCheckoutOtpSchema, verifyCheckoutOtpSchema } from '../validators/commerce.validators.js';

const r = Router();
r.use(optionalAuth);
r.post('/intent', validate(createCheckoutIntentSchema), c.createIntent);
r.get('/intent/:intentId', validate(checkoutStatusSchema), c.getIntent);
r.post('/send-otp', validate(sendCheckoutOtpSchema), c.sendOtp);
r.post('/verify-otp', validate(verifyCheckoutOtpSchema), c.verifyOtp);
r.get('/status/:intentId', validate(checkoutStatusSchema), c.getStatus);
export default r;
