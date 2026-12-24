import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const categorySchema = new Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
  description: { type: String, default: '' },
  image: { type: String, default: '' },
  imagePublicId: { type: String, default: '' },
  imagePreset: { type: String, enum: ['center', 'top', 'bottom', 'left', 'right', 'upper-body', 'lower-body', 'hero-left-space', 'hero-woman', 'hero-man', 'brand-left', 'brand-center', 'brand-right', 'detail-chest', 'detail-waist'], default: 'center' },
  parentCategory: { type: Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
  department: { type: String, enum: ['men', 'women', 'unisex'], default: 'unisex', index: true },
  active: { type: Boolean, default: true, index: true },
  archived: { type: Boolean, default: false, index: true },
  showInNavigation: { type: Boolean, default: true },
  showOnHomepage: { type: Boolean, default: false },
  displayOrder: { type: Number, default: 0 },
}, { timestamps: true });

export type CategoryDoc = InferSchemaType<typeof categorySchema> & { _id: mongoose.Types.ObjectId };
export const Category = mongoose.model('Category', categorySchema);
