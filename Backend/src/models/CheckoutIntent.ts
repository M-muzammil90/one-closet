import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const snapshotItemSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  variantId: { type: String, default: '' },
  color: { type: String, default: '' },
  size: { type: String, default: '' },
  quantity: { type: Number, required: true, min: 1 },
  title: String,
  slug: String,
  image: String,
  sku: String,
  unitPrice: Number,
  lineTotal: Number,
}, { _id: false });

const checkoutIntentSchema = new Schema({
  checkoutTokenHash: { type: String, required: true, unique: true, index: true },
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  shippingAddress: {
    name: String, phone: String, line1: String, line2: String, city: String, state: String, postalCode: String, country: { type: String, default: 'Pakistan' },
  },
  validatedCartSnapshot: { type: [snapshotItemSchema], default: [] },
  coupon: { code: { type: String, default: '' }, discountAmount: { type: Number, default: 0 } },
  pricingSnapshot: { subtotal: Number, discount: Number, shippingFee: Number, total: Number },
  notes: { type: String, default: '' },
  status: { type: String, enum: ['pending_otp', 'otp_sent', 'otp_verified', 'price_confirmation_required', 'order_creating', 'order_created', 'verified', 'completed', 'expired', 'cancelled', 'failed'], default: 'pending_otp', index: true },
  requiresPriceConfirmation: { type: Boolean, default: false },
  acceptedPricingTotal: { type: Number, default: 0 },
  priceConfirmedAt: { type: Date, default: null },
  expiresAt: { type: Date, required: true },
  verifiedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
  order: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
  otpSendLockUntil: { type: Date, default: null },
  otpResendCount: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

checkoutIntentSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type CheckoutIntentDoc = InferSchemaType<typeof checkoutIntentSchema> & { _id: mongoose.Types.ObjectId };
export const CheckoutIntent = mongoose.model('CheckoutIntent', checkoutIntentSchema);
