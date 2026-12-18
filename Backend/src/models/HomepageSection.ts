import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const homepageSectionSchema = new Schema({
  key: { type: String, default: '' },
  type: { type: String, required: true },
  label: { type: String, default: '' },
  visible: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
  content: { type: Schema.Types.Mixed, default: {} },
}, { timestamps: true });

export type HomepageSectionDoc = InferSchemaType<typeof homepageSectionSchema> & { _id: mongoose.Types.ObjectId };
export const HomepageSection = mongoose.model('HomepageSection', homepageSectionSchema);
