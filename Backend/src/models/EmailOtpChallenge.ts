import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const otpSchema = new Schema({
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  purpose: { type: String, enum: ['register', 'checkout', 'password_reset'], required: true, index: true },
  hashedOtp: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  maxAttempts: { type: Number, default: 5 },
  resendAvailableAt: { type: Date, required: true },
  consumedAt: { type: Date, default: null },
  associatedCheckoutIntent: { type: Schema.Types.ObjectId, ref: 'CheckoutIntent', default: null },
  meta: { type: Schema.Types.Mixed, default: {} },
}, { timestamps: true });

otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpSchema.index({ email: 1, purpose: 1, consumedAt: 1 });

export type EmailOtpChallengeDoc = InferSchemaType<typeof otpSchema> & { _id: mongoose.Types.ObjectId };
export const EmailOtpChallenge = mongoose.model('EmailOtpChallenge', otpSchema);
