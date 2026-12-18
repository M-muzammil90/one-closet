import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const contactSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  subject: { type: String, default: '' },
  message: { type: String, required: true },
  status: { type: String, enum: ['new', 'read', 'resolved'], default: 'new' },
}, { timestamps: true });

export type ContactMessageDoc = InferSchemaType<typeof contactSchema> & { _id: mongoose.Types.ObjectId };
export const ContactMessage = mongoose.model('ContactMessage', contactSchema);
