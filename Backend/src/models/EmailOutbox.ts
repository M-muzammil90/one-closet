import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const emailOutboxSchema = new Schema({
  eventKey: { type: String, required: true, unique: true, index: true },
  order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  kind: { type: String, enum: ['customer_confirmation', 'admin_new_order', 'order_status', 'payment_confirmation'], required: true },
  recipient: { type: String, required: true, lowercase: true, trim: true },
  statusSnapshot: { type: String, default: '' },
  courierNameSnapshot: { type: String, default: '' },
  trackingNumberSnapshot: { type: String, default: '' },
  status: { type: String, enum: ['pending', 'processing', 'sent', 'failed'], default: 'pending', index: true },
  attempts: { type: Number, default: 0, min: 0 },
  availableAt: { type: Date, default: Date.now, index: true },
  lockedUntil: { type: Date, default: null },
  sentAt: { type: Date, default: null },
  lastErrorCode: { type: String, default: '' },
}, { timestamps: true });

emailOutboxSchema.index({ status: 1, availableAt: 1, lockedUntil: 1 });

export type EmailOutboxDoc = InferSchemaType<typeof emailOutboxSchema> & { _id: mongoose.Types.ObjectId };
export const EmailOutbox = mongoose.model('EmailOutbox', emailOutboxSchema);
