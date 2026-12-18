import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const bannerSchema = new Schema({
  name: { type: String, default: '' },
  title: { type: String, default: '' },
  desktopImage: { type: String, default: '' },
  mobileImage: { type: String, default: '' },
  desktopImagePublicId: { type: String, default: '' },
  mobileImagePublicId: { type: String, default: '' },
  heading: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  description: { type: String, default: '' },
  buttonText: { type: String, default: '' },
  buttonLink: { type: String, default: '' },
  secondaryButtonText: { type: String, default: '' },
  secondaryButtonLink: { type: String, default: '' },
  textAlignment: { type: String, default: 'left' },
  imagePosition: { type: String, default: 'center' },
  overlayStrength: { type: Number, default: 40 },
  textTheme: { type: String, default: 'light' },
  location: { type: String, default: 'homepage_hero', index: true },
  categorySlug: { type: String, default: '' },
  displayOrder: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
}, { timestamps: true });

export type BannerDoc = InferSchemaType<typeof bannerSchema> & { _id: mongoose.Types.ObjectId };
export const Banner = mongoose.model('Banner', bannerSchema);
