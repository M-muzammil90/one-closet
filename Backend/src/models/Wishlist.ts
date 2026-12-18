import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const wishlistSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  products: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
}, { timestamps: true });

export type WishlistDoc = InferSchemaType<typeof wishlistSchema> & { _id: mongoose.Types.ObjectId };
export const Wishlist = mongoose.model('Wishlist', wishlistSchema);
