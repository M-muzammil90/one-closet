import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const mediaSchema = new Schema({
  name: { type: String, default: '' },
  url: { type: String, required: true },
  publicId: { type: String, default: '' },
  category: { type: String, default: 'upload' },
  alt: { type: String, default: '' },
  sizeLabel: { type: String, default: '' },
  mimeType: { type: String, default: '' },
  width: { type: Number, default: 0 },
  height: { type: Number, default: 0 },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

export type MediaDoc = InferSchemaType<typeof mediaSchema> & { _id: mongoose.Types.ObjectId };
export const Media = mongoose.model('Media', mediaSchema);
