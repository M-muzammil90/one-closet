import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const cmsSchema = new Schema({
  key: { type: String, required: true, unique: true, default: 'main' },
  brandName: { type: String, default: 'ZEVRANO' },
  storeName: { type: String, default: 'ZEVRANO' },
  tagline: { type: String, default: 'Contemporary Menswear & Womenswear' },
  logoText: { type: String, default: 'ZEVRANO' },
  logo: { type: String, default: '' },
  currency: { type: String, default: 'PKR' },
  currencyCode: { type: String, default: 'PKR' },
  currencySymbol: { type: String, default: 'Rs.' },
  announcementText: { type: String, default: '' },
  announcementEnabled: { type: Boolean, default: false },
  announcementLink: { type: String, default: '/shop' },
  supportEmail: { type: String, default: '' },
  supportPhone: { type: String, default: '' },
  whatsappNumber: { type: String, default: '' },
  address: { type: String, default: '' },
  city: { type: String, default: '' },
  deliveryNote: { type: String, default: 'Cash on Delivery available across Pakistan.' },
  shippingFee: { type: Number, default: 250, min: 0 },
  freeShippingThreshold: { type: Number, default: 5000, min: 0 },
  codEnabled: { type: Boolean, default: true },
  supportHours: { type: String, default: '' },
  storeEnabled: { type: Boolean, default: true },
  socialLinks: {
    instagram: { type: String, default: '' },
    facebook: { type: String, default: '' },
    tiktok: { type: String, default: '' },
    youtube: { type: String, default: '' },
  },
  // Storefront appearance tokens (admin-managed). Kept separate from product color variants.
  theme: { type: Schema.Types.Mixed, default: {} },
  settings: { type: Schema.Types.Mixed, default: {} },
  navigation: { type: [Schema.Types.Mixed], default: [] },
  footer: { type: [Schema.Types.Mixed], default: [] },
}, { timestamps: true });

export type CmsSettingsDoc = InferSchemaType<typeof cmsSchema> & { _id: mongoose.Types.ObjectId };
export const CmsSettings = mongoose.model('CmsSettings', cmsSchema);
