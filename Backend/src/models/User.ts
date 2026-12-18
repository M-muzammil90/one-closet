import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const addressSchema = new Schema({
  label: { type: String, default: 'Home' },
  name: { type: String, default: '' },
  phone: { type: String, default: '' },
  line1: { type: String, default: '' },
  line2: { type: String, default: '' },
  city: { type: String, default: '' },
  state: { type: String, default: '' },
  postalCode: { type: String, default: '' },
  country: { type: String, default: 'Pakistan' },
  isDefault: { type: Boolean, default: false },
}, { _id: true });

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  normalizedEmail: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
  passwordHash: { type: String, required: true },
  phone: { type: String, default: '' },
  phoneVerified: { type: Boolean, default: false },
  emailVerified: { type: Boolean, default: false },
  role: { type: String, enum: ['admin', 'customer'], default: 'customer', index: true },
  accountStatus: { type: String, enum: ['pending', 'active', 'suspended'], default: 'pending', index: true },
  profileImage: { type: String, default: '' },
  notes: { type: String, default: '' },
  addresses: { type: [addressSchema], default: [] },
  lastLoginAt: { type: Date, default: null },
}, { timestamps: true });

userSchema.methods.toSafeJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  return obj;
};

export type UserDoc = InferSchemaType<typeof userSchema> & { _id: mongoose.Types.ObjectId; toSafeJSON: () => any };
export const User = mongoose.model('User', userSchema);
