import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const rowSchema = new Schema({ size: String, measurements: { type: Schema.Types.Mixed, default: {} } }, { _id: false });
const sgSchema = new Schema({
  title: { type: String, required: true },
  categorySlug: { type: String, default: '' },
  fitNote: { type: String, default: '' },
  columns: { type: [{ key: String, label: String }], default: [] },
  rows: { type: [rowSchema], default: [] },
}, { timestamps: true });
export type SizeGuideDoc = InferSchemaType<typeof sgSchema> & { _id: mongoose.Types.ObjectId };
export const SizeGuide = mongoose.model('SizeGuide', sgSchema);
