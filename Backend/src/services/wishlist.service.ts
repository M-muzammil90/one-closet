import { Wishlist } from '../models/Wishlist.js';
import { Product } from '../models/Product.js';
import { asObjectId } from '../utils/db.js';
import { AppError } from '../utils/http.js';

export async function getWishlist(userId: string) {
  let wl = await Wishlist.findOne({ user: asObjectId(userId) }).populate({ path: 'products', select: 'title slug images price salePrice status department category', populate: { path: 'category', select: 'name slug' } });
  if (!wl) wl = await Wishlist.create({ user: userId, products: [] });
  wl.products = (wl.products as any[]).filter((p: any) => p && p.status === 'active') as any;
  await wl.save();
  return wl;
}
export async function addToWishlist(userId: string, productId: string) {
  const product = await Product.findById(asObjectId(productId, 'product id'));
  if (!product || product.status !== 'active') throw new AppError(404, 'Product not found');
  const wl = await Wishlist.findOneAndUpdate({ user: userId }, { $addToSet: { products: product._id } }, { upsert: true, returnDocument: 'after' });
  return wl;
}
export async function removeFromWishlist(userId: string, productId: string) {
  const wl = await Wishlist.findOneAndUpdate({ user: userId }, { $pull: { products: asObjectId(productId, 'product id') } }, { returnDocument: 'after' });
  return wl;
}
export async function clearWishlist(userId: string) {
  const wl = await Wishlist.findOneAndUpdate({ user: userId }, { $set: { products: [] } }, { returnDocument: 'after', upsert: true });
  return wl;
}
