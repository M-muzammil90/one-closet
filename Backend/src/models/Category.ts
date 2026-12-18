import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const categorySchema = new Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
  description: { type: String, default: '' },
  image: { type: String, default: '' },
  imagePublicId: { type: String, default: '' },
  parentCategory: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
  department: { type: String, enum: ['men', 'women', 'unisex'], default: 'unisex' },
  active: { type: Boolean, default: true },
  showInNavigation: { type: Boolean, default: true },
  showOnHomepage: { type: Boolean, default: false },
  displayOrder: { type: Number, default: 0 },
}, { timestamps: true });

export type CategoryDoc = InferSchemaType<typeof categorySchema> & { _id: mongoose.Types.ObjectId };
export const Category = mongoose.model('Category', categorySchema);
