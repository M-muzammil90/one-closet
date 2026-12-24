import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const otpRateLimitSchema = new Schema({
  key: { type: String, required: true, unique: true, index: true },
  count: { type: Number, required: true, default: 0, min: 0 },
  windowExpiresAt: { type: Date, required: true, index: true },
  lockUntil: { type: Date, default: null },
}, { timestamps: true });

// Keep the rate-limit window index non-TTL: deployments may already have this
// index without TTL options. Expire operational buckets using a separate key.
otpRateLimitSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60, name: 'otpRateLimit_createdAt_ttl' });

export type OtpRateLimitDoc = InferSchemaType<typeof otpRateLimitSchema> & { _id: mongoose.Types.ObjectId };
export const OtpRateLimit = mongoose.model('OtpRateLimit', otpRateLimitSchema);
