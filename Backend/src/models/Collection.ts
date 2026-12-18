import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const collectionSchema = new Schema({
  title: { type: String, required: true },
  slug: { type: String, required: true, unique: true, index: true },
  subtitle: { type: String, default: '' },
  description: { type: String, default: '' },
  image: { type: String, default: '' },
  imagePublicId: { type: String, default: '' },
  productIds: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
  featured: { type: Boolean, default: false },
  visible: { type: Boolean, default: true },
  displayOrder: { type: Number, default: 0 },
}, { timestamps: true });
export type CollectionDoc = InferSchemaType<typeof collectionSchema> & { _id: mongoose.Types.ObjectId };
export const Collection = mongoose.model('Collection', collectionSchema);
