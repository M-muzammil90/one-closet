import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const variantSchema = new Schema({
  size: { type: String, required: true },
  color: { type: String, required: true },
  sku: { type: String, required: true },
  stock: { type: Number, required: true, min: 0, default: 0 },
  reservedStock: { type: Number, required: true, min: 0, default: 0 },
  price: { type: Number, default: null },
}, { _id: true });

const productSchema = new Schema({
  title: { type: String, required: true, trim: true },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
  description: { type: String, default: '' },
  details: { type: [String], default: [] },
  care: { type: [String], default: [] },
  fabric: { type: String, default: '' },
  fit: { type: String, default: '' },
  sku: { type: String, default: '', index: true },
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  department: { type: String, enum: ['men', 'women', 'unisex'], default: 'unisex', index: true },
  price: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, default: null },
  salePrice: { type: Number, default: null },
  images: { type: [{ url: String, alt: String, publicId: String, preset: String, tone: String }], default: [] },
  variants: { type: [variantSchema], default: [] },
  colors: { type: [{ name: String, hex: String, imageIndex: Number, tone: String }], default: [] },
  sizes: { type: [String], default: [] },
  status: { type: String, enum: ['active', 'draft', 'archived'], default: 'draft', index: true },
  featured: { type: Boolean, default: false },
  newArrival: { type: Boolean, default: false },
  displayOrder: { type: Number, default: 0 },
  seo: { title: { type: String, default: '' }, description: { type: String, default: '' } },
}, { timestamps: true });

productSchema.index({ title: 'text', description: 'text', fabric: 'text' });

export type ProductDoc = InferSchemaType<typeof productSchema> & { _id: mongoose.Types.ObjectId };
export const Product = mongoose.model('Product', productSchema);
