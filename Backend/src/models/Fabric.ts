import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const fabricSchema = new Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true, index: true },
  category: { type: String, default: '' },
  weightGsm: { type: String, default: '' },
  composition: { type: String, default: '' },
  feel: { type: String, default: '' },
  season: { type: String, default: '' },
  careSummary: { type: String, default: '' },
  description: { type: String, default: '' },
  price: { type: Number, default: 0 },
  salePrice: { type: Number, default: null },
  image: { type: String, default: '' },
  imagePublicId: { type: String, default: '' },
  imagePreset: { type: String, enum: ['center', 'top', 'bottom', 'left', 'right', 'upper-body', 'lower-body', 'hero-left-space', 'hero-woman', 'hero-man', 'brand-left', 'brand-center', 'brand-right', 'detail-chest', 'detail-waist'], default: 'center' },
  swatchHex: { type: String, default: '#ccc' },
  featured: { type: Boolean, default: false },
  approvedForHome: { type: Boolean, default: false },
  visible: { type: Boolean, default: true },
  displayOrder: { type: Number, default: 0 },
}, { timestamps: true });
export type FabricDoc = InferSchemaType<typeof fabricSchema> & { _id: mongoose.Types.ObjectId };
export const Fabric = mongoose.model('Fabric', fabricSchema);
