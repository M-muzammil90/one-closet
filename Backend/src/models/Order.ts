import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const orderItemSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
  title: { type: String, required: true },
  slug: { type: String, default: '' },
  image: { type: String, default: '' },
  sku: { type: String, default: '' },
  variantId: { type: String, default: '' },
  color: { type: String, default: '' },
  size: { type: String, default: '' },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true, min: 0 },
  lineTotal: { type: Number, required: true, min: 0 },
}, { _id: false });

const statusHistorySchema = new Schema({
  status: { type: String, required: true },
  note: { type: String, default: '' },
  at: { type: Date, default: Date.now },
}, { _id: false });

const orderSchema = new Schema({
  orderNumber: { type: String, required: true, unique: true, index: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  customerAccountDeletedAt: { type: Date, default: null, index: true },
  customerName: { type: String, required: true },
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  phone: { type: String, required: true },
  emailVerifiedForOrder: { type: Boolean, default: false },
  shippingAddress: {
    line1: { type: String, required: true },
    line2: { type: String, default: '' },
    city: { type: String, required: true },
    state: { type: String, default: '' },
    postalCode: { type: String, default: '' },
    country: { type: String, default: 'Pakistan' },
  },
  items: { type: [orderItemSchema], required: true },
  subtotal: { type: Number, required: true, min: 0 },
  discount: { type: Number, required: true, min: 0, default: 0 },
  shippingFee: { type: Number, required: true, min: 0, default: 0 },
  total: { type: Number, required: true, min: 0 },
  coupon: { code: { type: String, default: '' }, discountAmount: { type: Number, default: 0 } },
  paymentMethod: { type: String, enum: ['cod'], default: 'cod' },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
  orderStatus: { type: String, enum: ['order_placed','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled'], default: 'order_placed', index: true },
  courierName: { type: String, default: '' },
  trackingNumber: { type: String, default: '' },
  statusHistory: { type: [statusHistorySchema], default: [] },
  notes: { type: String, default: '' },
}, { timestamps: true });

export type OrderDoc = InferSchemaType<typeof orderSchema> & { _id: mongoose.Types.ObjectId };
export const Order = mongoose.model('Order', orderSchema);
