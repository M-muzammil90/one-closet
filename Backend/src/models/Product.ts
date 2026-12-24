import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const variantSchema = new Schema({
  size: {
    type: String,
    required: true,
    trim: true,
  },
  color: {
    type: String,
    required: true,
    trim: true,
  },
  colorHex: {
    type: String,
    default: '',
  },
  sku: {
    type: String,
    required: true,
    trim: true,
  },
  stock: {
    type: Number,
    required: true,
    min: 0,
    default: 0,
  },
  reservedStock: {
    type: Number,
    required: true,
    min: 0,
    default: 0,
  },
  price: {
    type: Number,
    default: null,
    min: 0,
  },
  salePrice: {
    type: Number,
    default: null,
    min: 0,
  },
  images: {
    type: [{
      url: String,
      alt: String,
      publicId: String,
      preset: String,
      tone: String,
    }],
    default: [],
  },
  active: {
    type: Boolean,
    default: true,
  },
}, { _id: true });

const productSchema = new Schema({
  title: { type: String, required: true, trim: true },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
  description: { type: String, default: '' },
  shortDescription: { type: String, default: '' },
  details: { type: [String], default: [] },
  care: { type: [String], default: [] },
  fabric: { type: String, default: '' },
  materialComposition: { type: String, default: '' },
  fit: { type: String, default: '' },
  productType: { type: String, default: '' },
  sku: { type: String, default: '', index: true },
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  subcategory: { type: Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
  department: { type: String, enum: ['men', 'women', 'unisex'], default: 'unisex', index: true },
  price: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, default: null, min: 0 },
  salePrice: { type: Number, default: null, min: 0 },
  discountType: { type: String, enum: ['percentage', 'fixed', null], default: null },
  discountValue: { type: Number, default: null, min: 0 },
  discountStartAt: { type: Date, default: null },
  discountEndAt: { type: Date, default: null },
  discountActive: { type: Boolean, default: false },
  images: { type: [{ url: String, alt: String, publicId: String, preset: String, tone: String }], default: [] },
  variants: { type: [variantSchema], default: [] },
  // For simple products (no variants). null = not tracked (legacy-safe).
  inventoryStock: { type: Number, default: null, min: 0 },
  lowStockThreshold: { type: Number, default: 5, min: 0 },
  // Product-level color options (can be linked to centralized color catalog by name/slug).
  colors: { type: [{ name: String, hex: String, slug: String, imageIndex: Number, tone: String }], default: [] },
  sizes: { type: [String], default: [] },
  tags: { type: [String], default: [] },
  status: { type: String, enum: ['active', 'draft', 'archived'], default: 'draft', index: true },
  featured: { type: Boolean, default: false },
  newArrival: { type: Boolean, default: false },
  displayOrder: { type: Number, default: 0 },
  seo: { title: { type: String, default: '' }, description: { type: String, default: '' } },
}, { timestamps: true });

productSchema.index({ title: 'text', description: 'text', fabric: 'text', shortDescription: 'text', tags: 'text' });
productSchema.index({ status: 1, department: 1, category: 1, createdAt: -1 });
productSchema.index({ featured: 1, status: 1, displayOrder: 1 });

export type ProductDoc = InferSchemaType<typeof productSchema> & { _id: mongoose.Types.ObjectId };
export const Product = mongoose.model('Product', productSchema);

