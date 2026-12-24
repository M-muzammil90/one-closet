// import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
// import request from 'supertest';
// import mongoose from 'mongoose';
// import bcrypt from 'bcryptjs';

// function resolveSafeTestDb() {
//   const uri = process.env.MONGODB_URI_TEST || '';
//   const looksLocal = /localhost|127\.0\.0\.1|0\.0\.0\.0/.test(uri);
//   const allow = process.env.ALLOW_INTEGRATION_TESTS === 'true';
//   const looksTestDb = /test|vitest|local/i.test(uri);
//   const safe = Boolean(uri) && (looksLocal || (allow && looksTestDb));
//   return { uri, safe };
// }

// const testDb = resolveSafeTestDb();
// if (testDb.safe) {
//   process.env.MONGODB_URI = testDb.uri;
//   process.env.NODE_ENV = 'test';
//   process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
//   process.env.CLOUDINARY_API_KEY = 'test-key';
//   process.env.CLOUDINARY_API_SECRET = 'test-secret';
// }

// const sentEmails: Array<{ to: string; subject: string; text?: string; html: string }> = [];
// const destroyedPublicIds: string[] = [];
// let failDestroyFor = '';

// vi.mock('../src/config/mailer.js', () => ({
//   isMailConfigured: () => true,
//   getTransporter: () => ({}),
//   sendMail: async (opts: { to: string; subject: string; html: string; text?: string }) => {
//     sentEmails.push(opts);
//     return { accepted: [opts.to], messageId: `mock-${Date.now()}` };
//   },
// }));

// vi.mock('../src/config/cloudinary.js', () => ({
//   cloudinaryConfigured: true,
//   cloudinary: {
//     uploader: {
//       destroy: async (publicId: string) => {
//         if (failDestroyFor && publicId === failDestroyFor) {
//           throw new Error('Simulated Cloudinary destroy failure');
//         }
//         destroyedPublicIds.push(publicId);
//         return { result: 'ok' };
//       },
//       upload_stream: () => {
//         throw new Error('Not used in gap-closure test');
//       },
//     },
//   },
// }));

// import { app } from '../src/app.js';
// import { connectDb } from '../src/config/db.js';
// import { User } from '../src/models/User.js';
// import { Category } from '../src/models/Category.js';
// import { Product } from '../src/models/Product.js';
// import { Collection } from '../src/models/Collection.js';
// import { Coupon } from '../src/models/Coupon.js';
// import { Banner } from '../src/models/Banner.js';
// import { Fabric } from '../src/models/Fabric.js';
// import { Media } from '../src/models/Media.js';
// import { Order } from '../src/models/Order.js';
// import { Cart } from '../src/models/Cart.js';
// import { CheckoutIntent } from '../src/models/CheckoutIntent.js';
// import { EmailOtpChallenge } from '../src/models/EmailOtpChallenge.js';
// import { InventoryHistory } from '../src/models/InventoryHistory.js';
// import { CmsSettings } from '../src/models/CmsSettings.js';
// import { findAssetReferences, safeDeleteCloudinaryAssets } from '../src/utils/mediaCleanup.js';

// function lastOtpFor(email: string): string {
//   for (let i = sentEmails.length - 1; i >= 0; i -= 1) {
//     if (sentEmails[i].to.toLowerCase() === email.toLowerCase()) {
//       const m = `${sentEmails[i].text || ''} ${sentEmails[i].html || ''}`.match(/\b(\d{6})\b/);
//       if (m) return m[1];
//     }
//   }
//   return '';
// }

// const addr = {
//   line1: '123 Test Street',
//   city: 'Lahore',
//   state: 'Punjab',
//   postalCode: '54000',
//   country: 'Pakistan',
// };

// describe.skipIf(!testDb.safe)('ZEVRANO Final Gap Closure Integration Tests', () => {
//   const tag = `gc-${Date.now().toString(36)}`;
//   const adminEmail = `${tag}-admin@zevrano.test`;
//   const custAEmail = `${tag}-a@zevrano.test`;
//   const custBEmail = `${tag}-b@zevrano.test`;
//   const password = 'StrongPassword123!';

//   let adminToken = '';
//   let custAToken = '';
//   let custBToken = '';
//   let categoryId = '';
//   let createdProductIds: string[] = [];
//   let createdCollectionIds: string[] = [];
//   let createdBannerIds: string[] = [];
//   let createdFabricIds: string[] = [];
//   let createdMediaIds: string[] = [];

//   beforeAll(async () => {
//     await connectDb();
//     const passwordHash = await bcrypt.hash(password, 10);
//     await User.insertMany([
//       { name: 'GC Admin', email: adminEmail, normalizedEmail: adminEmail, passwordHash, role: 'admin', accountStatus: 'active', emailVerified: true },
//       { name: 'GC Cust A', email: custAEmail, normalizedEmail: custAEmail, passwordHash, role: 'customer', accountStatus: 'active', emailVerified: true },
//       { name: 'GC Cust B', email: custBEmail, normalizedEmail: custBEmail, passwordHash, role: 'customer', accountStatus: 'active', emailVerified: true },
//     ]);

//     const loginAdmin = await request(app).post('/api/v1/auth/login').send({ email: adminEmail, password });
//     adminToken = loginAdmin.body?.data?.accessToken || '';
//     const loginA = await request(app).post('/api/v1/auth/login').send({ email: custAEmail, password });
//     custAToken = loginA.body?.data?.accessToken || '';
//     const loginB = await request(app).post('/api/v1/auth/login').send({ email: custBEmail, password });
//     custBToken = loginB.body?.data?.accessToken || '';

//     const cat = await Category.create({ name: `GC Cat ${tag}`, slug: `gc-cat-${tag}`, department: 'men', active: true });
//     categoryId = String(cat._id);
//   }, 25000);

//   afterAll(async () => {
//     const emails = [adminEmail, custAEmail, custBEmail];
//     const users = await User.find({ normalizedEmail: { $in: emails } }).select('_id');
//     const userIds = users.map((u) => u._id);

//     await Promise.all([
//       Order.deleteMany({ email: { $in: emails } }),
//       CheckoutIntent.deleteMany({ email: { $in: emails } }),
//       EmailOtpChallenge.deleteMany({ email: { $in: emails } }),
//       Cart.deleteMany({ user: { $in: userIds } }),
//       InventoryHistory.deleteMany({ product: { $in: createdProductIds } }),
//       Product.deleteMany({ _id: { $in: createdProductIds } }),
//       Coupon.deleteMany({ code: { $regex: `^GC` } }),
//       Collection.deleteMany({ _id: { $in: createdCollectionIds } }),
//       Banner.deleteMany({ _id: { $in: createdBannerIds } }),
//       Fabric.deleteMany({ _id: { $in: createdFabricIds } }),
//       Media.deleteMany({ _id: { $in: createdMediaIds } }),
//       Category.deleteOne({ _id: categoryId }),
//       User.deleteMany({ normalizedEmail: { $in: emails } }),
//     ]);

//     await mongoose.disconnect();
//   }, 25000);

//   async function makeVariantProduct(opts: { price: number; stock: number; suffix: string }) {
//     const p = await Product.create({
//       title: `GC Tee ${opts.suffix}`,
//       slug: `${tag}-tee-${opts.suffix}`,
//       category: categoryId,
//       department: 'men',
//       price: opts.price,
//       status: 'active',
//       images: [{ url: `https://res.cloudinary.com/test-cloud/image/upload/${tag}-${opts.suffix}.jpg`, publicId: `zevrano/${tag}-${opts.suffix}`, alt: 'tee' }],
//       sizes: ['M'],
//       colors: [{ name: 'Black', hex: '#171717' }],
//       variants: [{ size: 'M', color: 'Black', sku: `${tag.toUpperCase()}-${opts.suffix.toUpperCase()}`, stock: opts.stock, active: true }],
//     });
//     createdProductIds.push(String(p._id));
//     return p;
//   }

//   async function makeSimpleProduct(opts: { price: number; stock: number; suffix: string }) {
//     const p = await Product.create({
//       title: `GC Cap ${opts.suffix}`,
//       slug: `${tag}-cap-${opts.suffix}`,
//       category: categoryId,
//       department: 'unisex',
//       price: opts.price,
//       status: 'active',
//       inventoryStock: opts.stock,
//       images: [{ url: `https://res.cloudinary.com/test-cloud/image/upload/${tag}-${opts.suffix}.jpg`, publicId: `zevrano/${tag}-${opts.suffix}`, alt: 'cap' }],
//       variants: [],
//     } as any);
//     createdProductIds.push(String(p._id));
//     return p;
//   }

//   async function createIntentAndOtp(token: string, email: string, items: any[], cartToken: string) {
//     const intentRes = await request(app)
//       .post('/api/v1/checkout/intent')
//       .set('Authorization', `Bearer ${token}`)
//       .set('x-cart-token', cartToken)
//       .send({ email, customerName: 'Test Buyer', phone: '03001234567', address: addr, items });
//     expect(intentRes.status).toBe(201);
//     const intentId = intentRes.body.data.intentId;
//     const checkoutToken = intentRes.body.data.checkoutToken;
//     const otpRes = await request(app)
//       .post('/api/v1/checkout/send-otp')
//       .set('Authorization', `Bearer ${token}`)
//       .send({ intentId, checkoutToken, email });
//     expect(otpRes.status).toBe(200);
//     return { intentId, checkoutToken, otp: lastOtpFor(email), pricing: intentRes.body.data.pricing };
//   }

//   // PRIORITY 1: Checkout confirmation tests
//   it('detects price change after intent creation, rejects stale acceptance, and accepts explicit new total', async () => {
//     const prod = await makeVariantProduct({ price: 2000, stock: 5, suffix: 'price1' });
//     const vId = String((prod.variants[0] as any)._id);
//     const cartToken = `ct-price1-${tag}`;

//     const r1 = await request(app)
//       .post('/api/v1/checkout/intent')
//       .set('x-cart-token', cartToken)
//       .send({ email: custAEmail, customerName: 'Cust A', phone: '03001234567', address: addr, items: [{ productId: String(prod._id), variantId: vId, quantity: 1 }] });
//     expect(r1.status).toBe(201);
//     const oldTotal = r1.body.data.pricing.total;

//     // Admin increases price
//     await Product.updateOne({ _id: prod._id }, { $set: { price: 3000 } });

//     // Re-intent without accepting new price => requiresPriceConfirmation
//     const r2 = await request(app)
//       .post('/api/v1/checkout/intent')
//       .set('x-cart-token', cartToken)
//       .send({ email: custAEmail, customerName: 'Cust A', phone: '03001234567', address: addr, items: [{ productId: String(prod._id), variantId: vId, quantity: 1 }] });
//     expect(r2.status).toBe(201);
//     expect(r2.body.data.requiresPriceConfirmation).toBe(true);
//     const newTotal = r2.body.data.pricing.total;
//     expect(newTotal).toBeGreaterThan(oldTotal);

//     // Sending OTP while price confirmation is pending => 409
//     const otpBlocked = await request(app)
//       .post('/api/v1/checkout/send-otp')
//       .set('x-cart-token', cartToken)
//       .send({ intentId: r2.body.data.intentId, checkoutToken: r2.body.data.checkoutToken, email: custAEmail });
//     expect(otpBlocked.status).toBe(409);

//     // Explicit acceptance with STALE old total => 409
//     const staleAccept = await request(app)
//       .post('/api/v1/checkout/intent')
//       .set('x-cart-token', cartToken)
//       .send({
//         email: custAEmail, customerName: 'Cust A', phone: '03001234567', address: addr,
//         items: [{ productId: String(prod._id), variantId: vId, quantity: 1 }],
//         acceptPriceChange: true,
//         acceptedPricingTotal: oldTotal,
//       });
//     expect(staleAccept.status).toBe(409);

//     // Explicit acceptance with NEW total => clears gate
//     const okAccept = await request(app)
//       .post('/api/v1/checkout/intent')
//       .set('x-cart-token', cartToken)
//       .send({
//         email: custAEmail, customerName: 'Cust A', phone: '03001234567', address: addr,
//         items: [{ productId: String(prod._id), variantId: vId, quantity: 1 }],
//         acceptPriceChange: true,
//         acceptedPricingTotal: newTotal,
//       });
//     expect(okAccept.status).toBe(201);
//     expect(okAccept.body.data.requiresPriceConfirmation).toBe(false);

//     // Now OTP succeeds
//     const otpOk = await request(app)
//       .post('/api/v1/checkout/send-otp')
//       .set('x-cart-token', cartToken)
//       .send({ intentId: okAccept.body.data.intentId, checkoutToken: okAccept.body.data.checkoutToken, email: custAEmail });
//     expect(otpOk.status).toBe(200);
//   }, 15000);

//   it('blocks order placement when price changes AFTER OTP issuance and leaves stock untouched', async () => {
//     const prod = await makeVariantProduct({ price: 2500, stock: 4, suffix: 'priceotp' });
//     const vId = String((prod.variants[0] as any)._id);
//     const { intentId, checkoutToken, otp } = await createIntentAndOtp(
//       custAToken, custAEmail, [{ productId: String(prod._id), variantId: vId, quantity: 1 }], `ct-otp-${tag}`
//     );

//     // Change price after OTP issued
//     await Product.updateOne({ _id: prod._id }, { $set: { price: 3200 } });

//     const verifyRes = await request(app)
//       .post('/api/v1/checkout/verify-otp')
//       .set('Authorization', `Bearer ${custAToken}`)
//       .send({ intentId, checkoutToken, email: custAEmail, otp });
//     expect(verifyRes.status).toBe(409);
//     expect(verifyRes.body?.error?.code).toBe('PRICE_CONFIRMATION_REQUIRED');

//     const freshProd = await Product.findById(prod._id);
//     expect((freshProd?.variants[0] as any).stock).toBe(4);
//   });

//   it('rejects expired checkout intent', async () => {
//     const prod = await makeVariantProduct({ price: 1500, stock: 3, suffix: 'exp' });
//     const vId = String((prod.variants[0] as any)._id);
//     const { intentId, checkoutToken, otp } = await createIntentAndOtp(
//       custAToken, custAEmail, [{ productId: String(prod._id), variantId: vId, quantity: 1 }], `ct-exp-${tag}`
//     );

//     await CheckoutIntent.updateOne({ _id: intentId }, { $set: { expiresAt: new Date(Date.now() - 60_000) } });

//     const verifyRes = await request(app)
//       .post('/api/v1/checkout/verify-otp')
//       .set('Authorization', `Bearer ${custAToken}`)
//       .send({ intentId, checkoutToken, email: custAEmail, otp });
//     expect(verifyRes.status).toBe(400);
//   });

//   it('handles duplicate and concurrent verify-otp requests for same intent idempotently', async () => {
//     const prod = await makeVariantProduct({ price: 1800, stock: 5, suffix: 'dup' });
//     const vId = String((prod.variants[0] as any)._id);
//     const { intentId, checkoutToken, otp } = await createIntentAndOtp(
//       custAToken, custAEmail, [{ productId: String(prod._id), variantId: vId, quantity: 1 }], `ct-dup-${tag}`
//     );

//     const [c1, c2] = await Promise.all([
//       request(app).post('/api/v1/checkout/verify-otp').set('Authorization', `Bearer ${custAToken}`).send({ intentId, checkoutToken, email: custAEmail, otp }),
//       request(app).post('/api/v1/checkout/verify-otp').set('Authorization', `Bearer ${custAToken}`).send({ intentId, checkoutToken, email: custAEmail, otp }),
//     ]);

//     const statuses = [c1.status, c2.status];
//     expect(statuses.some((s) => s === 201)).toBe(true);
//     expect(statuses.every((s) => [200, 201, 400, 409].includes(s))).toBe(true);

//     const orderCount = await Order.countDocuments({ 'items.product': prod._id });
//     expect(orderCount).toBe(1);
//     const fresh = await Product.findById(prod._id);
//     expect((fresh?.variants[0] as any).stock).toBe(4);
//     const histCount = await InventoryHistory.countDocuments({ product: prod._id, adjustmentType: 'order_deduction' });
//     expect(histCount).toBe(1);
//   }, 15000);

//   // PRIORITY 2: Inventory concurrency & consistency
//   it('prevents overselling when two customers buy the LAST variant item concurrently', async () => {
//     const prod = await makeVariantProduct({ price: 2200, stock: 1, suffix: 'racev' });
//     const vId = String((prod.variants[0] as any)._id);
//     const item = [{ productId: String(prod._id), variantId: vId, quantity: 1 }];

//     const [a, b] = await Promise.all([
//       createIntentAndOtp(custAToken, custAEmail, item, `ct-racev-a-${tag}`),
//       createIntentAndOtp(custBToken, custBEmail, item, `ct-racev-b-${tag}`),
//     ]);

//     const [rA, rB] = await Promise.all([
//       request(app).post('/api/v1/checkout/verify-otp').set('Authorization', `Bearer ${custAToken}`).send({ intentId: a.intentId, checkoutToken: a.checkoutToken, email: custAEmail, otp: a.otp }),
//       request(app).post('/api/v1/checkout/verify-otp').set('Authorization', `Bearer ${custBToken}`).send({ intentId: b.intentId, checkoutToken: b.checkoutToken, email: custBEmail, otp: b.otp }),
//     ]);

//     const successes = [rA, rB].filter((r) => r.status === 201);
//     const failures = [rA, rB].filter((r) => r.status === 409);
//     expect(successes.length).toBe(1);
//     expect(failures.length).toBe(1);

//     const fresh = await Product.findById(prod._id);
//     expect((fresh?.variants[0] as any).stock).toBe(0);
//     expect(await InventoryHistory.countDocuments({ product: prod._id, adjustmentType: 'order_deduction' })).toBe(1);
//   }, 15000);

//   it('prevents overselling on concurrent simple-product purchases and rolls back failed multi-item orders', async () => {
//     const cap = await makeSimpleProduct({ price: 900, stock: 1, suffix: 'races' });
//     const item = [{ productId: String(cap._id), quantity: 1 }];

//     const [a, b] = await Promise.all([
//       createIntentAndOtp(custAToken, custAEmail, item, `ct-races-a-${tag}`),
//       createIntentAndOtp(custBToken, custBEmail, item, `ct-races-b-${tag}`),
//     ]);

//     const [rA, rB] = await Promise.all([
//       request(app).post('/api/v1/checkout/verify-otp').set('Authorization', `Bearer ${custAToken}`).send({ intentId: a.intentId, checkoutToken: a.checkoutToken, email: custAEmail, otp: a.otp }),
//       request(app).post('/api/v1/checkout/verify-otp').set('Authorization', `Bearer ${custBToken}`).send({ intentId: b.intentId, checkoutToken: b.checkoutToken, email: custBEmail, otp: b.otp }),
//     ]);

//     expect([rA, rB].filter((r) => r.status === 201).length).toBe(1);
//     expect([rA, rB].filter((r) => r.status === 409).length).toBe(1);
//     const freshCap = await Product.findById(cap._id) as any;
//     expect(freshCap.inventoryStock).toBe(0);

//     // Multi-item rollback test: item1 has stock 2, item2 drops to 0 before verify
//     const p1 = await makeVariantProduct({ price: 1000, stock: 2, suffix: 'rb1' });
//     const p2 = await makeVariantProduct({ price: 1200, stock: 1, suffix: 'rb2' });
//     const intent = await createIntentAndOtp(
//       custAToken, custAEmail,
//       [
//         { productId: String(p1._id), variantId: String((p1.variants[0] as any)._id), quantity: 1 },
//         { productId: String(p2._id), variantId: String((p2.variants[0] as any)._id), quantity: 1 },
//       ],
//       `ct-rb-${tag}`
//     );
//     await Product.updateOne({ _id: p2._id, 'variants._id': (p2.variants[0] as any)._id }, { $set: { 'variants.$.stock': 0 } });
//     const failRes = await request(app).post('/api/v1/checkout/verify-otp').set('Authorization', `Bearer ${custAToken}`).send({ intentId: intent.intentId, checkoutToken: intent.checkoutToken, email: custAEmail, otp: intent.otp });
//     expect([400, 409]).toContain(failRes.status);

//     const p1After = await Product.findById(p1._id);
//     expect((p1After?.variants[0] as any).stock).toBe(2);
//     expect(await InventoryHistory.countDocuments({ product: p1._id, adjustmentType: 'order_deduction' })).toBe(0);
//   }, 15000);

//   it('restores stock exactly once across repeated and concurrent order cancellations', async () => {
//     const prod = await makeVariantProduct({ price: 2100, stock: 3, suffix: 'cancel' });
//     const vId = String((prod.variants[0] as any)._id);
//     const { intentId, checkoutToken, otp } = await createIntentAndOtp(
//       custAToken, custAEmail, [{ productId: String(prod._id), variantId: vId, quantity: 2 }], `ct-cancel-${tag}`
//     );

//     const orderRes = await request(app)
//       .post('/api/v1/checkout/verify-otp')
//       .set('Authorization', `Bearer ${custAToken}`)
//       .send({ intentId, checkoutToken, email: custAEmail, otp });
//     expect(orderRes.status).toBe(201);
//     const orderId = orderRes.body.data.order._id;

//     expect(((await Product.findById(prod._id))?.variants[0] as any).stock).toBe(1);

//     // Concurrent + repeated cancellation
//     const [c1, c2] = await Promise.all([
//       request(app).patch(`/api/v1/admin/orders/${orderId}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'cancelled', note: 'first' }),
//       request(app).patch(`/api/v1/admin/orders/${orderId}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'cancelled', note: 'second' }),
//     ]);
//     expect(c1.status).toBe(200);
//     expect(c2.status).toBe(200);

//     const c3 = await request(app).patch(`/api/v1/admin/orders/${orderId}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'cancelled', note: 'third' });
//     expect(c3.status).toBe(200);

//     expect(((await Product.findById(prod._id))?.variants[0] as any).stock).toBe(3);
//     expect(await InventoryHistory.countDocuments({ product: prod._id, adjustmentType: 'cancellation_restoration' })).toBe(1);
//   }, 15000);

//   // PRIORITY 5: Cloudinary replacement lifecycle
//   it('protects referenced assets from deletion and handles destroy failures gracefully', async () => {
//     const sharedUrl = `https://res.cloudinary.com/test-cloud/image/upload/${tag}-shared.jpg`;
//     const sharedPid = `zevrano/${tag}-shared`;
//     const col = await Collection.create({ title: `GC Col ${tag}`, slug: `gc-col-${tag}`, image: sharedUrl, imagePublicId: sharedPid });
//     createdCollectionIds.push(String(col._id));

//     const media = await Media.create({ name: 'shared.jpg', url: sharedUrl, publicId: sharedPid, category: 'collection' });
//     createdMediaIds.push(String(media._id));

//     const refs = await findAssetReferences({ url: sharedUrl, publicId: sharedPid });
//     expect(refs).toContain('collection');

//     // Media delete endpoint blocks in-use asset
//     const delBlocked = await request(app).delete(`/api/v1/media/${media._id}`).set('Authorization', `Bearer ${adminToken}`);
//     expect(delBlocked.status).toBe(409);
//     expect(delBlocked.body?.error?.code).toBe('MEDIA_IN_USE');

//     // safeDelete skips in-use asset
//     const skipRes = await safeDeleteCloudinaryAssets([{ url: sharedUrl, publicId: sharedPid }]);
//     expect(skipRes.skippedInUse).toContain(sharedPid);
//     expect(skipRes.deleted).not.toContain(sharedPid);

//     // Failed destroy does not throw
//     failDestroyFor = `zevrano/${tag}-broken`;
//     const failRes = await safeDeleteCloudinaryAssets([{ publicId: failDestroyFor }]);
//     expect(failRes.failed).toContain(failDestroyFor);
//     failDestroyFor = '';

//     // Replacing banner image triggers safe delete for old unreferenced asset
//     const oldBannerPid = `zevrano/${tag}-banner-old`;
//     const newBannerPid = `zevrano/${tag}-banner-new`;
//     const ban = await Banner.create({
//       title: `GC Banner ${tag}`,
//       location: 'homepage_mid',
//       desktopImage: `https://res.cloudinary.com/test-cloud/image/upload/${tag}-banner-old.jpg`,
//       desktopImagePublicId: oldBannerPid,
//       active: true,
//     } as any);
//     createdBannerIds.push(String(ban._id));

//     const patchBan = await request(app)
//       .patch(`/api/v1/cms/banners/${ban._id}`)
//       .set('Authorization', `Bearer ${adminToken}`)
//       .send({
//         desktopImage: `https://res.cloudinary.com/test-cloud/image/upload/${tag}-banner-new.jpg`,
//         desktopImagePublicId: newBannerPid,
//       });
//     expect(patchBan.status).toBe(200);
//     expect(destroyedPublicIds).toContain(oldBannerPid);
//   });

//   // PRIORITY 6: Security regressions
//   it('blocks mass assignment on collections, admin access by customer, and cross-customer order IDOR', async () => {
//     const col = await Collection.create({ title: `GC Sec ${tag}`, slug: `gc-sec-${tag}` });
//     createdCollectionIds.push(String(col._id));

//     const massAssign = await request(app)
//       .patch(`/api/v1/collections/${col._id}`)
//       .set('Authorization', `Bearer ${adminToken}`)
//       .send({ title: 'Updated', __proto__: {}, injectedField: 'hack' });
//     expect(massAssign.status).toBe(400);

//     const custAdmin = await request(app)
//       .get('/api/v1/admin/dashboard')
//       .set('Authorization', `Bearer ${custAToken}`);
//     expect(custAdmin.status).toBe(403);

//     const orderA = await Order.create({
//       orderNumber: `GC-IDOR-${tag}`,
//       user: (await User.findOne({ normalizedEmail: custAEmail }))!._id,
//       customerName: 'Cust A',
//       email: custAEmail,
//       phone: '03001234567',
//       shippingAddress: addr,
//       items: [],
//       subtotal: 1000,
//       discount: 0,
//       shippingFee: 0,
//       total: 1000,
//       paymentMethod: 'cod',
//       paymentStatus: 'pending',
//       orderStatus: 'order_placed',
//     });

//     const idorRes = await request(app)
//       .get(`/api/v1/orders/my/${orderA._id}`)
//       .set('Authorization', `Bearer ${custBToken}`);
//     expect(idorRes.status).toBe(404);
//   });

//   // PRODUCT DISCOUNT & PRICING SECURITY E2E
//   it('validates discounts, enforces backend pricing in cart/checkout/order, and ignores client price manipulation', async () => {
//     // Reject invalid percentage (>100) and fixed discount (> price) and negative salePrice
//     const badPct = await request(app).post('/api/v1/products').set('Authorization', `Bearer ${adminToken}`).send({
//       title: `Bad Pct ${tag}`, category: categoryId, department: 'men', price: 1000, discountType: 'percentage', discountValue: 150, discountActive: true, status: 'active',
//     });
//     expect(badPct.status).toBe(400);

//     const badFixed = await request(app).post('/api/v1/products').set('Authorization', `Bearer ${adminToken}`).send({
//       title: `Bad Fixed ${tag}`, category: categoryId, department: 'men', price: 1000, discountType: 'fixed', discountValue: 1500, discountActive: true, status: 'active',
//     });
//     expect(badFixed.status).toBe(400);

//     const badSale = await request(app).post('/api/v1/products').set('Authorization', `Bearer ${adminToken}`).send({
//       title: `Bad Sale ${tag}`, category: categoryId, department: 'men', price: 1000, salePrice: -10, status: 'active',
//     });
//     expect(badSale.status).toBe(400);

//     // Create valid 20% discounted product
//     const createRes = await request(app).post('/api/v1/products').set('Authorization', `Bearer ${adminToken}`).send({
//       title: `Disc Tee ${tag}`,
//       category: categoryId,
//       department: 'men',
//       price: 2000,
//       discountType: 'percentage',
//       discountValue: 20,
//       discountActive: true,
//       status: 'active',
//       images: [{ url: `https://res.cloudinary.com/test-cloud/image/upload/${tag}-disc.jpg`, alt: 'disc' }],
//       sizes: ['M'],
//       colors: [{ name: 'Black', hex: '#171717' }],
//       variants: [{ size: 'M', color: 'Black', sku: `${tag.toUpperCase()}-DISC`, stock: 5, active: true }],
//     });
//     expect(createRes.status).toBe(201);
//     const prod = createRes.body.data.item;
//     createdProductIds.push(String(prod._id));
//     expect(prod.effectivePrice).toBe(1600);
//     expect(prod.discountPercent).toBe(20);
//     expect(prod.isOnSale).toBe(true);

//     // Client tries to send manipulated price inside checkout intent payload
//     const vId = String(prod.variants[0]._id);
//     const intentRes = await request(app)
//       .post('/api/v1/checkout/intent')
//       .set('Authorization', `Bearer ${custAToken}`)
//       .set('x-cart-token', `ct-disc-${tag}`)
//       .send({
//         email: custAEmail,
//         customerName: 'Disc Buyer',
//         phone: '03001234567',
//         address: addr,
//         items: [{ productId: String(prod._id), variantId: vId, quantity: 1, price: 1, unitPrice: 1, lineTotal: 1 }],
//       });
//     // Strict schema rejects injected price fields OR authoritative pricing ignores them
//     expect([201, 400]).toContain(intentRes.status);
//     if (intentRes.status === 201) {
//       expect(intentRes.body.data.pricing.subtotal).toBe(1600);
//     }

//     // Valid checkout intent uses authoritative discounted price (1600, not 2000)
//     const validIntent = await request(app)
//       .post('/api/v1/checkout/intent')
//       .set('Authorization', `Bearer ${custAToken}`)
//       .set('x-cart-token', `ct-disc-ok-${tag}`)
//       .send({
//         email: custAEmail,
//         customerName: 'Disc Buyer',
//         phone: '03001234567',
//         address: addr,
//         items: [{ productId: String(prod._id), variantId: vId, quantity: 1 }],
//       });
//     expect(validIntent.status).toBe(201);
//     expect(validIntent.body.data.pricing.subtotal).toBe(1600);

//     // Disable discount via PATCH -> returns to full price 2000
//     const patchOff = await request(app)
//       .patch(`/api/v1/products/${prod._id}`)
//       .set('Authorization', `Bearer ${adminToken}`)
//       .send({ discountActive: false });
//     expect(patchOff.status).toBe(200);
//     expect(patchOff.body.data.item.effectivePrice).toBe(2000);
//     expect(patchOff.body.data.item.isOnSale).toBe(false);
//   }, 15000);

//   // TASK 1 & 3: Dynamic category-based inventory API + authorization
//   it('returns populated categories in admin inventory, persists variant updates, and blocks unauthorized access', async () => {
//     const dynCatRes = await request(app)
//       .post('/api/v1/categories')
//       .set('Authorization', `Bearer ${adminToken}`)
//       .send({ name: `Dyn Inv Cat ${tag}`, department: 'women', active: true });
//     expect(dynCatRes.status).toBe(201);
//     const dynCatId = dynCatRes.body.data.item._id;

//     try {
//       const prodRes = await request(app)
//         .post('/api/v1/products')
//         .set('Authorization', `Bearer ${adminToken}`)
//         .send({
//           title: `Dyn Inv Dress ${tag}`,
//           category: dynCatId,
//           department: 'women',
//           price: 4200,
//           status: 'active',
//           images: [{ url: `https://res.cloudinary.com/test-cloud/image/upload/${tag}-dyninv.jpg`, alt: 'dress' }],
//           sizes: ['S', 'M'],
//           colors: [{ name: 'Ivory', hex: '#F6F2EB' }],
//           variants: [
//             { size: 'S', color: 'Ivory', sku: `${tag.toUpperCase()}-DYN-S`, stock: 2, active: true },
//             { size: 'M', color: 'Ivory', sku: `${tag.toUpperCase()}-DYN-M`, stock: 7, active: true },
//           ],
//         });
//       expect(prodRes.status).toBe(201);
//       const dynProd = prodRes.body.data.item;
//       createdProductIds.push(String(dynProd._id));
//       const vSId = String(dynProd.variants[0]._id);

//       // Unauthorized customer cannot read or mutate inventory
//       const unauthList = await request(app).get('/api/v1/admin/inventory').set('Authorization', `Bearer ${custAToken}`);
//       expect(unauthList.status).toBe(403);
//       const unauthPatch = await request(app)
//         .patch(`/api/v1/products/${dynProd._id}/variants/${vSId}/stock`)
//         .set('Authorization', `Bearer ${custAToken}`)
//         .send({ stock: 99 });
//       expect(unauthPatch.status).toBe(403);

//       // Authorized admin fetches dynamic inventory with populated category
//       const invRes = await request(app).get('/api/v1/admin/inventory').set('Authorization', `Bearer ${adminToken}`);
//       expect(invRes.status).toBe(200);
//       const listed = (invRes.body.data.items || []).find((i: any) => String(i._id) === String(dynProd._id));
//       expect(listed).toBeTruthy();
//       expect(listed.category?.name).toBe(`Dyn Inv Cat ${tag}`);
//       expect(listed.variants.length).toBe(2);

//       // Negative stock rejected
//       const negRes = await request(app)
//         .patch(`/api/v1/products/${dynProd._id}/variants/${vSId}/stock`)
//         .set('Authorization', `Bearer ${adminToken}`)
//         .send({ stock: -5 });
//       expect(negRes.status).toBe(400);

//       // Valid stock update persists and reflects in subsequent GET /api/v1/admin/inventory
//       const updRes = await request(app)
//         .patch(`/api/v1/products/${dynProd._id}/variants/${vSId}/stock`)
//         .set('Authorization', `Bearer ${adminToken}`)
//         .send({ stock: 12 });
//       expect(updRes.status).toBe(200);

//       const invAfter = await request(app).get('/api/v1/admin/inventory').set('Authorization', `Bearer ${adminToken}`);
//       const listedAfter = (invAfter.body.data.items || []).find((i: any) => String(i._id) === String(dynProd._id));
//       expect(listedAfter.variants.find((v: any) => String(v._id) === vSId)?.stock).toBe(12);
//     } finally {
//       await Category.deleteOne({ _id: dynCatId });
//     }
//   });

//   // COUPON SYSTEM: datetime, validation, checkout, concurrency, no negative total
//   it('validates coupon datetimes, limits, concurrency, and checkout pricing without negative totals', async () => {
//     const prod = await makeVariantProduct({ price: 1000, stock: 10, suffix: 'cpn' });
//     const vId = String((prod.variants[0] as any)._id);
//     const codePrefix = `GC${tag.replace(/[^A-Za-z0-9]/g, '').toUpperCase()}`;

//     // 1. Reject date-only and invalid ISO datetimes
//     const badDateOnly = await request(app).post('/api/v1/coupons').set('Authorization', `Bearer ${adminToken}`).send({
//       code: `${codePrefix}BAD1`, discountType: 'percentage', discountValue: 10, expiryDate: '2027-12-31',
//     });
//     expect(badDateOnly.status).toBe(400);

//     const badDateStr = await request(app).post('/api/v1/coupons').set('Authorization', `Bearer ${adminToken}`).send({
//       code: `${codePrefix}BAD2`, discountType: 'percentage', discountValue: 10, expiryDate: 'not-a-date',
//     });
//     expect(badDateStr.status).toBe(400);

//     // 2. Reject expiry earlier than or equal to start
//     const badOrderDates = await request(app).post('/api/v1/coupons').set('Authorization', `Bearer ${adminToken}`).send({
//       code: `${codePrefix}BAD3`, discountType: 'percentage', discountValue: 10,
//       startDate: '2027-06-01T10:00:00.000Z', expiryDate: '2027-05-01T10:00:00.000Z',
//     });
//     expect(badOrderDates.status).toBe(400);

//     // 3. Reject invalid percentage (>100) and negative fixed
//     expect((await request(app).post('/api/v1/coupons').set('Authorization', `Bearer ${adminToken}`).send({
//       code: `${codePrefix}BAD4`, discountType: 'percentage', discountValue: 150,
//     })).status).toBe(400);
//     expect((await request(app).post('/api/v1/coupons').set('Authorization', `Bearer ${adminToken}`).send({
//       code: `${codePrefix}BAD5`, discountType: 'fixed', discountValue: -50,
//     })).status).toBe(400);

//     // 4. Create valid coupon with offset ISO datetime and optional null expiry
//     const offsetRes = await request(app).post('/api/v1/coupons').set('Authorization', `Bearer ${adminToken}`).send({
//       code: `${codePrefix}OFF`, discountType: 'percentage', discountValue: 15,
//       startDate: '2025-01-01T00:00:00+05:00', expiryDate: null, active: true,
//     });
//     expect(offsetRes.status).toBe(201);
//     expect(offsetRes.body.data.item.expiryDate).toBeNull();

//     // 5. Duplicate code rejected (409)
//     const dupRes = await request(app).post('/api/v1/coupons').set('Authorization', `Bearer ${adminToken}`).send({
//       code: `${codePrefix}OFF`, discountType: 'percentage', discountValue: 15,
//     });
//     expect(dupRes.status).toBe(409);

//     // 6. Future startDate, expired expiryDate, inactive coupon rejected on /validate
//     await Coupon.create([
//       { code: `${codePrefix}FUT`, discountType: 'percentage', discountValue: 10, startDate: new Date(Date.now() + 86400_000), active: true },
//       { code: `${codePrefix}EXP`, discountType: 'percentage', discountValue: 10, expiryDate: new Date(Date.now() - 86400_000), active: true },
//       { code: `${codePrefix}OFF2`, discountType: 'percentage', discountValue: 10, active: false },
//     ]);
//     for (const c of [`${codePrefix}FUT`, `${codePrefix}EXP`, `${codePrefix}OFF2`]) {
//       const vRes = await request(app).post('/api/v1/coupons/validate').set('Authorization', `Bearer ${custAToken}`).send({ code: c, subtotal: 2000 });
//       expect(vRes.status).toBe(200);
//       expect(vRes.body.data.valid).toBe(false);
//     }

//     // 7. No negative final total when fixed discount exceeds subtotal
//     await Coupon.create({ code: `${codePrefix}HUGE`, discountType: 'fixed', discountValue: 5000, active: true });
//     const hugeVal = await request(app).post('/api/v1/coupons/validate').set('Authorization', `Bearer ${custAToken}`).send({ code: `${codePrefix}HUGE`, subtotal: 1000 });
//     expect(hugeVal.status).toBe(200);
//     expect(hugeVal.body.data.valid).toBe(true);
//     expect(hugeVal.body.data.discountAmount).toBe(1000);

//     const hugeIntent = await request(app)
//       .post('/api/v1/checkout/intent')
//       .set('Authorization', `Bearer ${custAToken}`)
//       .set('x-cart-token', `ct-huge-${tag}`)
//       .send({
//         email: custAEmail, customerName: 'Huge Coupon', phone: '03001234567', address: addr,
//         couponCode: `${codePrefix}HUGE`,
//         items: [{ productId: String(prod._id), variantId: vId, quantity: 1 }],
//       });
//     expect(hugeIntent.status).toBe(201);
//     expect(hugeIntent.body.data.pricing.subtotal).toBe(1000);
//     expect(hugeIntent.body.data.pricing.discount).toBe(1000);
//     expect(hugeIntent.body.data.pricing.total).toBeGreaterThanOrEqual(0);

//     // 8. Concurrent usage limit enforcement (usageLimit = 1, 2 buyers race)
//     const limitCode = `${codePrefix}ONE`;
//     await Coupon.create({ code: limitCode, discountType: 'percentage', discountValue: 10, usageLimit: 1, active: true });
//     const mk = async (tok: string, em: string, ct: string) => {
//       const i = await request(app).post('/api/v1/checkout/intent').set('Authorization', `Bearer ${tok}`).set('x-cart-token', ct).send({
//         email: em, customerName: 'Race Coupon', phone: '03001234567', address: addr, couponCode: limitCode,
//         items: [{ productId: String(prod._id), variantId: vId, quantity: 1 }],
//       });
//       expect(i.status).toBe(201);
//       await request(app).post('/api/v1/checkout/send-otp').set('Authorization', `Bearer ${tok}`).send({ intentId: i.body.data.intentId, checkoutToken: i.body.data.checkoutToken, email: em });
//       return { intentId: i.body.data.intentId, checkoutToken: i.body.data.checkoutToken, email: em, otp: lastOtpFor(em) };
//     };
//     const [uA, uB] = await Promise.all([
//       mk(custAToken, custAEmail, `ct-cpn-a-${tag}`),
//       mk(custBToken, custBEmail, `ct-cpn-b-${tag}`),
//     ]);
//     const [oA, oB] = await Promise.all([
//       request(app).post('/api/v1/checkout/verify-otp').set('Authorization', `Bearer ${custAToken}`).send(uA),
//       request(app).post('/api/v1/checkout/verify-otp').set('Authorization', `Bearer ${custBToken}`).send(uB),
//     ]);
//     expect([oA, oB].filter((r) => r.status === 201).length).toBe(1);
//     expect([oA, oB].filter((r) => r.status === 400).length).toBe(1);
//   }, 20000);

//   it('allows creating a new checkout intent with the same cartToken after a previous order completed', async () => {
//     const prod = await makeVariantProduct({ price: 1400, stock: 5, suffix: 'repeatct' });
//     const vId = String((prod.variants[0] as any)._id);
//     const sameCartToken = `ct-repeat-${tag}`;
//     const items = [{ productId: String(prod._id), variantId: vId, quantity: 1 }];

//     // First order with sameCartToken
//     const first = await createIntentAndOtp(custAToken, custAEmail, items, sameCartToken);
//     const v1 = await request(app)
//       .post('/api/v1/checkout/verify-otp')
//       .set('Authorization', `Bearer ${custAToken}`)
//       .send({ intentId: first.intentId, checkoutToken: first.checkoutToken, email: custAEmail, otp: first.otp });
//     expect(v1.status).toBe(201);

//     // Second checkout intent using the exact same x-cart-token must NOT throw E11000 500
//     const second = await createIntentAndOtp(custAToken, custAEmail, items, sameCartToken);
//     expect(second.intentId).not.toBe(first.intentId);
//     expect(second.checkoutToken).not.toBe(first.checkoutToken);

//     const v2 = await request(app)
//       .post('/api/v1/checkout/verify-otp')
//       .set('Authorization', `Bearer ${custAToken}`)
//       .send({ intentId: second.intentId, checkoutToken: second.checkoutToken, email: custAEmail, otp: second.otp });
//     expect(v2.status).toBe(201);
//   });
// });
