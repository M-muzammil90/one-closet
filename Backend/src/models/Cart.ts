import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const cartItemSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  variantId: { type: String, default: '' },
  color: { type: String, default: '' },
  size: { type: String, default: '' },
  quantity: { type: Number, required: true, min: 1 },
  unitPriceSnapshot: { type: Number, default: 0 }, // informational only; server recalculates
}, { _id: true });

const cartSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  anonymousCartTokenHash: { type: String, default: null, index: true },
  items: { type: [cartItemSchema], default: [] },
}, { timestamps: true });

export type CartDoc = InferSchemaType<typeof cartSchema> & { _id: mongoose.Types.ObjectId };
export const Cart = mongoose.model('Cart', cartSchema);
