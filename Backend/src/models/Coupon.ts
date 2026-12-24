import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const couponSchema = new Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
  description: { type: String, default: '' },
  discountType: { type: String, enum: ['percentage', 'fixed'], required: true },
  discountValue: { type: Number, required: true, min: 0 },
  minimumOrder: { type: Number, default: 0, min: 0 },
  maximumDiscount: { type: Number, default: null, min: 0 },
  usageLimit: { type: Number, default: 0, min: 0 },
  usageCount: { type: Number, default: 0, min: 0 },
  perUserUsageLimit: { type: Number, default: 0, min: 0 },
  startDate: { type: Date, default: null },
  expiryDate: { type: Date, default: null },
  active: { type: Boolean, default: true },
}, { timestamps: true });

couponSchema.index({ active: 1, startDate: 1, expiryDate: 1 });

export type CouponDoc = InferSchemaType<typeof couponSchema> & { _id: mongoose.Types.ObjectId };
export const Coupon = mongoose.model('Coupon', couponSchema);
