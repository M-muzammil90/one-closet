import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const sessionSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionId: { type: String, unique: true, sparse: true, index: true },
  hashedRefreshToken: { type: String, required: true, index: true },
  previousHashedRefreshToken: { type: String, default: null },
  rotatedAt: { type: Date, default: null },
  lastActivityAt: { type: Date, default: Date.now, index: true },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
  userAgent: { type: String, default: '' },
  ip: { type: String, default: '' },
}, { timestamps: true });

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ user: 1, revokedAt: 1, lastActivityAt: -1 });

export type RefreshSessionDoc = InferSchemaType<typeof sessionSchema> & { _id: mongoose.Types.ObjectId };
export const RefreshSession = mongoose.model('RefreshSession', sessionSchema);
