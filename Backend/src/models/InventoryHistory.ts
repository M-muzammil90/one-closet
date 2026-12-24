import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const inventoryHistorySchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  variantId: { type: String, default: '', index: true },
  sku: { type: String, default: '' },
  productTitle: { type: String, default: '' },
  variantLabel: { type: String, default: '' },
  previousStock: { type: Number, required: true },
  newStock: { type: Number, required: true },
  quantityChanged: { type: Number, required: true },
  adjustmentType: {
    type: String,
    enum: ['stock_add', 'stock_reduce', 'manual_adjustment', 'order_deduction', 'cancellation_restoration', 'migration'],
    required: true,
    index: true,
  },
  reason: { type: String, default: '' },
  adminUser: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  order: { type: Schema.Types.ObjectId, ref: 'Order', default: null, index: true },
  orderNumber: { type: String, default: '' },
  meta: { type: Schema.Types.Mixed, default: {} },
}, { timestamps: true });

inventoryHistorySchema.index({ createdAt: -1 });
inventoryHistorySchema.index({ product: 1, variantId: 1, createdAt: -1 });

export type InventoryHistoryDoc = InferSchemaType<typeof inventoryHistorySchema> & { _id: mongoose.Types.ObjectId };
export const InventoryHistory = mongoose.model('InventoryHistory', inventoryHistorySchema);
