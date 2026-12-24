import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import { slugifyText } from '../utils/crypto.js';

const colorSchema = new Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
  hex: { type: String, required: true, trim: true },
  swatchImage: { type: String, default: '' },
  swatchImagePublicId: { type: String, default: '' },
  active: { type: Boolean, default: true, index: true },
  displayOrder: { type: Number, default: 0 },
}, { timestamps: true });

colorSchema.pre('validate', function () {
  if (!this.slug && this.name) this.slug = slugifyText(this.name);
  if (this.slug) this.slug = slugifyText(this.slug);
});

export type ColorDoc = InferSchemaType<typeof colorSchema> & { _id: mongoose.Types.ObjectId };
export const Color = mongoose.model('Color', colorSchema);
