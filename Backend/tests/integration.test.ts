// import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
// import request from 'supertest';
// import mongoose from 'mongoose';
// import bcrypt from 'bcryptjs';

// function resolveSafeTestDb() {
//   const uri = process.env.MONGODB_URI_TEST || '';
//   const allow = process.env.ALLOW_INTEGRATION_TESTS === 'true';
//   const looksLocal = /localhost|127\.0\.0\.1|0\.0\.0\.0/.test(uri);
//   const looksTestDb = /test|vitest|local/i.test(uri);
//   const safe = Boolean(uri) && (looksLocal || (allow && looksTestDb));
//   return { uri, safe };
// }

// const testDb = resolveSafeTestDb();
// if (testDb.safe) {
//   process.env.MONGODB_URI = testDb.uri;
//   process.env.NODE_ENV = 'test';
// }

// const sentEmails: Array<{ to: string; subject: string; text?: string; html: string }> = [];
// let failNextEmail = false;

// vi.mock('../src/config/mailer.js', () => ({
//   isMailConfigured: () => true,
//   getTransporter: () => ({}),
//   sendMail: async (opts: { to: string; subject: string; html: string; text?: string }) => {
//     if (failNextEmail) {
//       failNextEmail = false;
//       const { AppError } = await import('../src/utils/http.js');
//       throw new AppError(502, 'Simulated SMTP delivery failure', 'EMAIL_DELIVERY_FAILED');
//     }
//     sentEmails.push(opts);
//     return { accepted: [opts.to], messageId: `mock-${Date.now()}` };
//   },
// }));

// import { app } from '../src/app.js';
// import { connectDb } from '../src/config/db.js';
// import { User } from '../src/models/User.js';
// import { Category } from '../src/models/Category.js';
// import { Product } from '../src/models/Product.js';
// import { Coupon } from '../src/models/Coupon.js';
// import { InventoryHistory } from '../src/models/InventoryHistory.js';
// import { Order } from '../src/models/Order.js';
// import { Cart } from '../src/models/Cart.js';
// import { Wishlist } from '../src/models/Wishlist.js';
// import { CheckoutIntent } from '../src/models/CheckoutIntent.js';
// import { EmailOtpChallenge } from '../src/models/EmailOtpChallenge.js';
// import { RefreshSession } from '../src/models/RefreshSession.js';
// import { Banner } from '../src/models/Banner.js';
// import { Review } from '../src/models/Review.js';

// function extractOtp(text = ''): string {
//   const m = text.match(/\b(\d{6})\b/);
//   return m ? m[1] : '';
// }

// describe.skipIf(!testDb.safe)('ZEVRANO End-to-End Integration (isolated test DB)', () => {
//   const tag = Date.now().toString(36);
//   const adminEmail = `test-admin-${tag}@zevrano.test`;
//   const customerEmail = `test-cust-${tag}@zevrano.test`;
//   const password = 'StrongPassword123!';

//   let adminToken = '';
//   let customerToken = '';
//   let customerCookies: string[] = [];
//   let createdCategoryId = '';
//   let createdProductId = '';
//   let createdProductSlug = '';
//   let createdVariantId = '';
//   let createdCouponId = '';
//   let createdBannerId = '';
//   let createdOrderId = '';
//   let createdOrderNumber = '';
//   let createdReviewId = '';

//   beforeAll(async () => {
//     await connectDb();
//     const passwordHash = await bcrypt.hash(password, 10);
//     await User.create({
//       name: 'Test Admin',
//       email: adminEmail,
//       normalizedEmail: adminEmail,
//       passwordHash,
//       role: 'admin',
//       accountStatus: 'active',
//       emailVerified: true,
//     });
//   }, 20000);

//   afterAll(async () => {
//     const emails = [adminEmail, customerEmail];
//     const users = await User.find({ normalizedEmail: { $in: emails } }).select('_id');
//     const userIds = users.map((u) => u._id);

//     await Promise.all([
//       createdOrderId ? Order.deleteOne({ _id: createdOrderId }) : Promise.resolve(),
//       CheckoutIntent.deleteMany({ email: { $in: emails } }),
//       EmailOtpChallenge.deleteMany({ email: { $in: emails } }),
//       RefreshSession.deleteMany({ user: { $in: userIds } }),
//       Cart.deleteMany({ user: { $in: userIds } }),
//       Wishlist.deleteMany({ user: { $in: userIds } }),
//       createdProductId ? Product.deleteOne({ _id: createdProductId }) : Promise.resolve(),
//       createdCategoryId ? Category.deleteOne({ _id: createdCategoryId }) : Promise.resolve(),
//       createdCouponId ? Coupon.deleteOne({ _id: createdCouponId }) : Promise.resolve(),
//       createdBannerId ? Banner.deleteOne({ _id: createdBannerId }) : Promise.resolve(),
//       createdReviewId ? Review.deleteOne({ _id: createdReviewId }) : Promise.resolve(),
//       User.deleteMany({ normalizedEmail: { $in: emails } }),
//     ]);

//     await mongoose.disconnect();
//   }, 20000);

//   it('reports healthy database connection on /health, /api/health, /api/v1/health and serves SEO routes', async () => {
//     const res0 = await request(app).get('/health');
//     expect(res0.status).toBe(200);
//     expect(res0.body.ok).toBe(true);
//     expect(res0.body.database).toBe('connected');

//     const res1 = await request(app).get('/api/health');
//     expect(res1.status).toBe(200);
//     expect(res1.body.ok).toBe(true);
//     expect(res1.body.database).toBe('connected');

//     const res2 = await request(app).get('/api/v1/health');
//     expect(res2.status).toBe(200);
//     expect(res2.body.ok).toBe(true);

//     const robotsRes = await request(app).get('/robots.txt');
//     expect(robotsRes.status).toBe(200);
//     expect(robotsRes.text).toContain('Disallow: /admin');

//     const sitemapRes = await request(app).get('/sitemap.xml');
//     expect(sitemapRes.status).toBe(200);
//     expect(sitemapRes.text).toContain('<urlset');
//   });

//   it('registers customer, enforces email OTP, prevents admin role escalation, and logs in', async () => {
//     // Email failure is reported honestly
//     failNextEmail = true;
//     const failReg = await request(app).post('/api/v1/auth/register').send({
//       name: 'Test Customer',
//       email: customerEmail,
//       phone: '03001234567',
//       password,
//       role: 'admin',
//     });
//     expect(failReg.status).toBe(502);

//     // Valid registration
//     const reg = await request(app).post('/api/v1/auth/register').send({
//       name: 'Test Customer',
//       email: customerEmail,
//       phone: '03001234567',
//       password,
//       role: 'admin', // attempted escalation must be ignored
//     });
//     expect(reg.status).toBe(201);
//     expect(reg.body.ok).toBe(true);

//     const dbUser = await User.findOne({ normalizedEmail: customerEmail });
//     expect(dbUser).toBeTruthy();
//     expect(dbUser!.role).toBe('customer');
//     expect(dbUser!.emailVerified).toBe(false);
//     expect(dbUser!.accountStatus).toBe('pending');
//     expect(dbUser!.passwordHash).not.toBe(password);

//     // Cannot login before email verification
//     const unverifiedLogin = await request(app).post('/api/v1/auth/login').send({
//       email: customerEmail,
//       password,
//     });
//     expect(unverifiedLogin.status).toBe(403);

//     // Verify OTP from captured email
//     const otpMail = sentEmails.find((m) => m.to === customerEmail && m.subject.includes('Verify'));
//     const otp = extractOtp(otpMail?.text || otpMail?.html || '');
//     expect(otp).toMatch(/^\d{6}$/);

//     const verify = await request(app).post('/api/v1/auth/verify-email').send({
//       email: customerEmail,
//       otp,
//     });
//     expect(verify.status).toBe(200);

//     const verifiedUser = await User.findOne({ normalizedEmail: customerEmail });
//     expect(verifiedUser!.emailVerified).toBe(true);
//     expect(verifiedUser!.accountStatus).toBe('active');

//     // Duplicate email rejected
//     const dup = await request(app).post('/api/v1/auth/register').send({
//       name: 'Dup User',
//       email: customerEmail,
//       phone: '03001234567',
//       password,
//     });
//     expect(dup.status).toBe(409);

//     // Invalid password rejected
//     const badLogin = await request(app).post('/api/v1/auth/login').send({
//       email: customerEmail,
//       password: 'WrongPassword123',
//     });
//     expect(badLogin.status).toBe(401);

//     // Valid login + guest cart merge token
//     const login = await request(app).post('/api/v1/auth/login').send({
//       email: customerEmail,
//       password,
//     });
//     expect(login.status).toBe(200);
//     expect(login.body.data.accessToken).toBeTruthy();
//     expect(login.body.data.user.role).toBe('customer');
//     customerToken = login.body.data.accessToken;
//     customerCookies = login.headers['set-cookie'] || [];

//     // Protected route check
//     const noAuthMe = await request(app).get('/api/v1/auth/me');
//     expect(noAuthMe.status).toBe(401);

//     const meRes = await request(app)
//       .get('/api/v1/auth/me')
//       .set('Authorization', `Bearer ${customerToken}`);
//     expect(meRes.status).toBe(200);
//     expect(meRes.body.data.user.email).toBe(customerEmail);

//     // Customer blocked from Admin endpoints
//     const custAdminAttempt = await request(app)
//       .get('/api/v1/admin/dashboard')
//       .set('Authorization', `Bearer ${customerToken}`);
//     expect(custAdminAttempt.status).toBe(403);
//   }, 20000);

//   it('allows Admin to create category, product, coupon, banner and rejects Base64 data URLs', async () => {
//     const adminLogin = await request(app).post('/api/v1/auth/login').send({
//       email: adminEmail,
//       password,
//     });
//     expect(adminLogin.status).toBe(200);
//     adminToken = adminLogin.body.data.accessToken;

//     // Create category
//     const catRes = await request(app)
//       .post('/api/v1/categories')
//       .set('Authorization', `Bearer ${adminToken}`)
//       .send({
//         name: `Test Outerwear ${tag}`,
//         description: 'Test category',
//         image: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
//         department: 'unisex',
//         active: true,
//       });
//     expect(catRes.status).toBe(201);
//     createdCategoryId = catRes.body.data.item._id;

//     // Reject Base64 data URL in product
//     const badProd = await request(app)
//       .post('/api/v1/products')
//       .set('Authorization', `Bearer ${adminToken}`)
//       .send({
//         title: `Base64 Jacket ${tag}`,
//         category: createdCategoryId,
//         price: 5000,
//         images: [{ url: 'data:image/png;base64,iVBORw0KGgo=', alt: 'bad' }],
//       });
//     expect(badProd.status).toBe(400);

//     // Create product
//     const prodRes = await request(app)
//       .post('/api/v1/products')
//       .set('Authorization', `Bearer ${adminToken}`)
//       .send({
//         title: `Test Heavyweight Tee ${tag}`,
//         description: 'Heavyweight 280 GSM cotton tee for integration test.',
//         category: createdCategoryId,
//         department: 'men',
//         price: 3500,
//         sku: `THT-${tag}`,
//         fabric: '280 GSM Cotton',
//         fit: 'Relaxed',
//         images: [{ url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg', alt: 'Tee' }],
//         colors: [{ name: 'Obsidian', hex: '#171717', imageIndex: 0 }],
//         sizes: ['M', 'L'],
//         variants: [
//           { color: 'Obsidian', size: 'M', sku: `THT-${tag}-M`, stock: 10 },
//           { color: 'Obsidian', size: 'L', sku: `THT-${tag}-L`, stock: 4 },
//         ],
//         status: 'active',
//         featured: true,
//         newArrival: true,
//       });
//     expect(prodRes.status).toBe(201);
//     createdProductId = prodRes.body.data.item._id;
//     createdProductSlug = prodRes.body.data.item.slug;
//     createdVariantId = prodRes.body.data.item.variants[0]._id;

//     // Public storefront fetches product & category
//     const pubList = await request(app).get('/api/v1/products').query({ search: tag });
//     expect(pubList.status).toBe(200);
//     expect(pubList.body.data.items.some((p: any) => p._id === createdProductId)).toBe(true);

//     const pubDetail = await request(app).get(`/api/v1/products/${createdProductSlug}`);
//     expect(pubDetail.status).toBe(200);
//     expect(pubDetail.body.data.item.title).toContain(tag);

//     // Admin updates variant stock
//     const stockRes = await request(app)
//       .patch(`/api/v1/products/${createdProductId}/variants/${createdVariantId}/stock`)
//       .set('Authorization', `Bearer ${adminToken}`)
//       .send({ stock: 12 });
//     expect(stockRes.status).toBe(200);
//     expect(stockRes.body.data.item.variants[0].stock).toBe(12);

//     // Create coupon
//     const couponCode = `SAVE10${tag.toUpperCase()}`;
//     const cpnRes = await request(app)
//       .post('/api/v1/coupons')
//       .set('Authorization', `Bearer ${adminToken}`)
//       .send({
//         code: couponCode,
//         discountType: 'percentage',
//         discountValue: 10,
//         minimumOrder: 2000,
//         usageLimit: 50,
//         active: true,
//       });
//     expect(cpnRes.status).toBe(201);
//     createdCouponId = cpnRes.body.data.item._id;

//     // Create banner
//     const banRes = await request(app)
//       .post('/api/v1/cms/banners')
//       .set('Authorization', `Bearer ${adminToken}`)
//       .send({
//         name: `Test Banner ${tag}`,
//         desktopImage: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
//         mobileImage: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
//         location: 'homepage_hero',
//         active: true,
//       });
//     expect(banRes.status).toBe(201);
//     createdBannerId = banRes.body.data.item._id;
//   }, 20000);

//   it('completes cart, wishlist, OTP checkout, stock deduction, order admin management, and stock restoration', async () => {
//     // Wishlist add & fetch
//     const wlAdd = await request(app)
//       .post(`/api/v1/wishlist/${createdProductId}`)
//       .set('Authorization', `Bearer ${customerToken}`);
//     expect(wlAdd.status).toBe(201);

//     const wlGet = await request(app)
//       .get('/api/v1/wishlist')
//       .set('Authorization', `Bearer ${customerToken}`);
//     expect(wlGet.status).toBe(200);
//     expect(wlGet.body.data.wishlist.products.some((p: any) => p._id === createdProductId)).toBe(true);

//     // Cart add item
//     const cartAdd = await request(app)
//       .post('/api/v1/cart/items')
//       .set('Authorization', `Bearer ${customerToken}`)
//       .send({
//         productId: createdProductId,
//         variantId: createdVariantId,
//         color: 'Obsidian',
//         size: 'M',
//         quantity: 2,
//       });
//     expect(cartAdd.status).toBe(201);
//     expect(cartAdd.body.data.cart.items.length).toBe(1);

//     // Create checkout intent with coupon
//     const couponDoc = await Coupon.findById(createdCouponId);
//     const intentRes = await request(app)
//       .post('/api/v1/checkout/intent')
//       .set('Authorization', `Bearer ${customerToken}`)
//       .send({
//         customerName: 'Test Customer',
//         phone: '03001234567',
//         email: customerEmail,
//         address: { line1: 'House 10, Gulberg', city: 'Lahore' },
//         couponCode: couponDoc!.code,
//       });
//     expect(intentRes.status).toBe(201);
//     const { intentId, checkoutToken, pricing } = intentRes.body.data;
//     expect(pricing.subtotal).toBe(7000);
//     expect(pricing.discount).toBe(700);
//     expect(pricing.shippingFee).toBe(0);
//     expect(pricing.total).toBe(6300);

//     // Send checkout OTP
//     const sendOtp = await request(app)
//       .post('/api/v1/checkout/send-otp')
//       .set('Authorization', `Bearer ${customerToken}`)
//       .send({ intentId, checkoutToken, email: customerEmail });
//     expect(sendOtp.status).toBe(200);

//     const checkoutMail = [...sentEmails].reverse().find((m) => m.to === customerEmail && m.subject.includes('Order'));
//     const otp = extractOtp(checkoutMail?.text || checkoutMail?.html || '');
//     expect(otp).toMatch(/^\d{6}$/);

//     // Wrong OTP fails
//     const wrongOtp = await request(app)
//       .post('/api/v1/checkout/verify-otp')
//       .set('Authorization', `Bearer ${customerToken}`)
//       .send({ intentId, checkoutToken, email: customerEmail, otp: '000000' });
//     expect(wrongOtp.status).toBe(400);

//     // Valid OTP places order, deducts stock (12 -> 10), clears cart
//     const placeRes = await request(app)
//       .post('/api/v1/checkout/verify-otp')
//       .set('Authorization', `Bearer ${customerToken}`)
//       .send({ intentId, checkoutToken, email: customerEmail, otp });
//     expect(placeRes.status).toBe(201);
//     expect(placeRes.body.data.alreadyPlaced).toBe(false);
//     createdOrderId = placeRes.body.data.order._id;
//     createdOrderNumber = placeRes.body.data.order.orderNumber;

//     const prodAfterOrder = await Product.findById(createdProductId);
//     expect(prodAfterOrder!.variants[0].stock).toBe(10);

//     const cartAfterOrder = await request(app)
//       .get('/api/v1/cart')
//       .set('Authorization', `Bearer ${customerToken}`);
//     expect(cartAfterOrder.body.data.cart.items.length).toBe(0);

//     // Admin sees order & dashboard stats
//     const adminOrders = await request(app)
//       .get('/api/v1/admin/orders')
//       .set('Authorization', `Bearer ${adminToken}`);
//     expect(adminOrders.status).toBe(200);
//     expect(adminOrders.body.data.items.some((o: any) => o._id === createdOrderId)).toBe(true);

//     const dash = await request(app)
//       .get('/api/v1/admin/dashboard')
//       .set('Authorization', `Bearer ${adminToken}`);
//     expect(dash.status).toBe(200);
//     expect(dash.body.data.stats.orderCount).toBeGreaterThanOrEqual(1);

//     // Public order tracking
//     const track = await request(app)
//       .get('/api/v1/orders/track')
//       .query({ orderNumber: createdOrderNumber, phone: '03001234567' });
//     expect(track.status).toBe(200);
//     expect(track.body.data.item.orderNumber).toBe(createdOrderNumber);

//     // Admin cancels order -> restores stock (10 -> 12)
//     const cancelRes = await request(app)
//       .patch(`/api/v1/admin/orders/${createdOrderId}/status`)
//       .set('Authorization', `Bearer ${adminToken}`)
//       .send({ status: 'cancelled', note: 'Test cancellation' });
//     expect(cancelRes.status).toBe(200);

//     const prodAfterCancel = await Product.findById(createdProductId);
//     expect(prodAfterCancel!.variants[0].stock).toBe(12);

//     // Customer submits review -> starts pending & hidden from public list until Admin approves
//     const submitReviewRes = await request(app)
//       .post('/api/v1/reviews')
//       .set('Authorization', `Bearer ${customerToken}`)
//       .send({
//         productId: createdProductId,
//         rating: 5,
//         title: 'Clean drape and heavyweight weave',
//         comment: 'The shoulder drop and cotton density feel very solid after washing.',
//       });
//     expect(submitReviewRes.status).toBe(201);
//     createdReviewId = submitReviewRes.body.data.item._id;
//     expect(submitReviewRes.body.data.item.moderationStatus).toBe('pending');
//     expect(submitReviewRes.body.data.item.product.slug).toBe(createdProductSlug);

//     const publicBeforeApprove = await request(app)
//       .get('/api/v1/reviews')
//       .query({ productId: createdProductId });
//     expect(publicBeforeApprove.status).toBe(200);
//     expect(publicBeforeApprove.body.data.items.some((r: any) => r._id === createdReviewId)).toBe(false);

//     const approveReviewRes = await request(app)
//       .patch(`/api/v1/reviews/${createdReviewId}/status`)
//       .set('Authorization', `Bearer ${adminToken}`)
//       .send({ status: 'approved' });
//     expect(approveReviewRes.status).toBe(200);
//     expect(approveReviewRes.body.data.item.moderationStatus).toBe('approved');
//     expect(approveReviewRes.body.data.item.product.title).toBeTruthy();

//     const publicAfterApprove = await request(app)
//       .get('/api/v1/reviews')
//       .query({ productId: createdProductId });
//     expect(publicAfterApprove.status).toBe(200);
//     const approvedItem = publicAfterApprove.body.data.items.find((r: any) => r._id === createdReviewId);
//     expect(approvedItem).toBeTruthy();
//     expect(approvedItem.user?.name).toBe('Test Customer');
//     expect(approvedItem.product?.slug).toBe(createdProductSlug);

//     // Logout invalidates refresh session
//     const logoutRes = await request(app)
//       .post('/api/v1/auth/logout')
//       .set('Cookie', customerCookies);
//     expect(logoutRes.status).toBe(200);

//     const refreshAfterLogout = await request(app)
//       .post('/api/v1/auth/refresh')
//       .set('Cookie', customerCookies);
//     expect(refreshAfterLogout.status).toBe(401);
//   }, 30000);


//   it('enforces checkout price confirmation and duplicate/concurrent safety', async () => {
//     // self-contained fixtures
//     if (!adminToken) {
//       const a = await request(app).post('/api/v1/auth/login').send({ email: adminEmail, password });
//       if (a.status === 200) adminToken = a.body.data.accessToken;
//       else {
//         const User = mongoose.model('User');
//         const hash = await bcrypt.hash(password, 10);
//         await User.create({ name:'Admin', email: adminEmail, passwordHash: hash, role:'admin', accountStatus:'active', emailVerified:true });
//         const a2 = await request(app).post('/api/v1/auth/login').send({ email: adminEmail, password });
//         adminToken = a2.body.data.accessToken;
//       }
//     }
//     if (!createdCategoryId) {
//       const cat = await request(app).post('/api/v1/categories').set('Authorization', `Bearer ${adminToken}`).send({ name: `Cat ${tag}`, description: 't', image: 'https://res.cloudinary.com/demo/image/upload/sample.jpg', department: 'unisex', active: true });
//       createdCategoryId = cat.body?.data?.item?._id;
//       if (!createdCategoryId) {
//         const Category = mongoose.model('Category');
//         const doc = await Category.create({ name: `Cat ${tag}`, slug: `cat-${tag}`, active: true, image: 'https://res.cloudinary.com/demo/image/upload/sample.jpg', department: 'unisex' });
//         createdCategoryId = String(doc._id);
//       }
//     }

//     const simpleRes = await request(app).post('/api/v1/products').set('Authorization', `Bearer ${adminToken}`).send({
//       title: `Simple Stock Item ${tag}`, category: createdCategoryId, department: 'men', price: 1000,
//       sku: `SMP-${tag}`, inventoryStock: 1, images: [{ url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg', alt: 'Simple' }], status: 'active',
//     });
//     expect(simpleRes.status).toBe(201);
//     const simpleId = simpleRes.body.data.item._id;

//     const cartToken = `guest-price-${tag}-${Date.now()}`;
//     const basePayload = { customerName: 'Test Customer', phone: '03001234567', email: customerEmail, address: { line1: 'House 10', city: 'Lahore' }, cartToken,
//       items: [{ productId: simpleId, quantity: 1 }] };
//     const intent1 = await request(app).post('/api/v1/checkout/intent').set('x-cart-token', cartToken).send(basePayload);
//     expect(intent1.status, JSON.stringify(intent1.body)).toBe(201);
//     expect(intent1.body.data.requiresPriceConfirmation).toBe(false);
//     const { intentId, checkoutToken, pricing } = intent1.body.data;
//     const oldTotal = pricing.total;

//     await request(app).patch(`/api/v1/products/${simpleId}`).set('Authorization', `Bearer ${adminToken}`).send({ price: 1500 });

//     const intent2 = await request(app).post('/api/v1/checkout/intent').set('x-cart-token', cartToken).send(basePayload);
//     expect(intent2.status).toBe(201);
//     expect(intent2.body.data.requiresPriceConfirmation).toBe(true);
//     expect(intent2.body.data.pricingChanged).toBe(true);
//     expect(intent2.body.data.pricing.total).toBeGreaterThan(oldTotal);

//     const blockedOtp = await request(app).post('/api/v1/checkout/send-otp').set('x-cart-token', cartToken).send({ intentId, checkoutToken, email: customerEmail });
//     expect(blockedOtp.status).toBe(409);
//     expect(blockedOtp.body.error.code).toBe('PRICE_CONFIRMATION_REQUIRED');

//     const badAccept = await request(app).post('/api/v1/checkout/intent').set('x-cart-token', cartToken).send({ ...basePayload, acceptPriceChange: true, acceptedPricingTotal: oldTotal });
//     expect(badAccept.status).toBe(409);

//     const accepted = await request(app).post('/api/v1/checkout/intent').set('x-cart-token', cartToken).send({ ...basePayload, acceptPriceChange: true, acceptedPricingTotal: intent2.body.data.pricing.total });
//     expect(accepted.status).toBe(201);
//     expect(accepted.body.data.requiresPriceConfirmation).toBe(false);

//     const sendOtp = await request(app).post('/api/v1/checkout/send-otp').set('x-cart-token', cartToken).send({ intentId, checkoutToken, email: customerEmail });
//     expect(sendOtp.status).toBe(200);
//     const mail = [...sentEmails].reverse().find((m) => m.to === customerEmail && m.subject.includes('Order'));
//     const otp = extractOtp(mail?.text || mail?.html || '');
//     expect(otp).toMatch(/^\d{6}$/);

//     // Price change AFTER OTP issuance -> verify requires reconfirmation
//     await request(app).patch(`/api/v1/products/${simpleId}`).set('Authorization', `Bearer ${adminToken}`).send({ price: 1600 });
//     const verifyAfterChange = await request(app).post('/api/v1/checkout/verify-otp').set('x-cart-token', cartToken).send({ intentId, checkoutToken, email: customerEmail, otp });
//     expect(verifyAfterChange.status).toBe(409);
//     expect(verifyAfterChange.body.error.code).toBe('PRICE_CONFIRMATION_REQUIRED');

//     const statusRes = await request(app).get(`/api/v1/checkout/status/${intentId}`).query({ token: checkoutToken });
//     expect(statusRes.status).toBe(200);
//     const currentTotal = statusRes.body.data.pricing.total;
//     const reconfirm2 = await request(app).post('/api/v1/checkout/intent').set('x-cart-token', cartToken).send({ ...basePayload, acceptPriceChange: true, acceptedPricingTotal: currentTotal });
//     expect(reconfirm2.status).toBe(201);
//     expect(reconfirm2.body.data.requiresPriceConfirmation).toBe(false);

//     await request(app).post('/api/v1/checkout/send-otp').set('x-cart-token', cartToken).send({ intentId, checkoutToken, email: customerEmail });
//     const mail2 = [...sentEmails].reverse().find((m) => m.to === customerEmail && m.subject.includes('Order'));
//     const otp2 = extractOtp(mail2?.text || mail2?.html || '');
//     const place = await request(app).post('/api/v1/checkout/verify-otp').set('x-cart-token', cartToken).send({ intentId, checkoutToken, email: customerEmail, otp: otp2 });
//     expect(place.status).toBe(201);
//     expect(place.body.data.order.total).toBe(currentTotal);

//     const dup = await request(app).post('/api/v1/checkout/verify-otp').set('x-cart-token', cartToken).send({ intentId, checkoutToken, email: customerEmail, otp: otp2 });
//     expect([200,201]).toContain(dup.status);
//     expect(dup.body.data.alreadyPlaced).toBe(true);

//     const prodAfter = await Product.findById(simpleId);
//     expect((prodAfter as any).inventoryStock).toBe(0);
//     const histories = await InventoryHistory.find({ product: simpleId, adjustmentType: 'order_deduction' });
//     expect(histories.length).toBe(1);
//   }, 30000);

//   it('prevents oversell on final variant stock and records cancellation restoration once', async () => {
//     // set variant stock to 1
//     await request(app).patch(`/api/v1/products/${createdProductId}/variants/${createdVariantId}/stock`).set('Authorization', `Bearer ${adminToken}`).send({ stock: 1 });
//     const vBefore = await Product.findById(createdProductId);
//     expect(vBefore!.variants[0].stock).toBe(1);

//     const mkIntent = async (email: string) => {
//       const cartToken = `ct-${Date.now()}-${Math.random().toString(16).slice(2)}`;
//       const create = await request(app).post('/api/v1/checkout/intent').set('x-cart-token', cartToken).send({
//         customerName: 'Race Buyer', phone: '03000000000', email, address: { line1: 'Line 1', city: 'Lahore' },
//         items: [{ productId: String(createdProductId), variantId: String(createdVariantId), color: 'Obsidian', size: 'M', quantity: 1 }]
//       });
//       expect(create.status).toBe(201);
//       const { intentId, checkoutToken } = create.body.data;
//       const otpSend = await request(app).post('/api/v1/checkout/send-otp').set('x-cart-token', cartToken).send({ intentId, checkoutToken, email });
//       expect(otpSend.status).toBe(200);
//       const mail = [...sentEmails].reverse().find((m) => m.to === email && m.subject.includes('Order'));
//       const otp = extractOtp(mail?.text || mail?.html || '');
//       return { intentId, checkoutToken, email, otp, cartToken };
//     };

//     const a = await mkIntent(`race1+${tag}@example.com`);
//     const b = await mkIntent(`race2+${tag}@example.com`);

//     const [r1, r2] = await Promise.all([
//       request(app).post('/api/v1/checkout/verify-otp').set('x-cart-token', a.cartToken).send({ intentId: a.intentId, checkoutToken: a.checkoutToken, email: a.email, otp: a.otp }),
//       request(app).post('/api/v1/checkout/verify-otp').set('x-cart-token', b.cartToken).send({ intentId: b.intentId, checkoutToken: b.checkoutToken, email: b.email, otp: b.otp }),
//     ]);
//     const statuses = [r1.status, r2.status].sort();
//     expect(statuses).toEqual([201, 409]);
//     const success = r1.status === 201 ? r1 : r2;
//     const fail = r1.status === 201 ? r2 : r1;
//     expect(success.body.data.alreadyPlaced).toBe(false);
//     expect([400,409]).toContain(fail.status);

//     const prodAfter = await Product.findById(createdProductId);
//     expect(prodAfter!.variants[0].stock).toBe(0);
//     const orderId = success.body.data.order._id;
//     const deductions = await InventoryHistory.find({ order: orderId, product: createdProductId, variantId: String(createdVariantId), adjustmentType: 'order_deduction' });
//     expect(deductions.length).toBe(1);

//     // cancel and restore once; repeat cancel should not restock
//     const cancel1 = await request(app).patch(`/api/v1/admin/orders/${orderId}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'cancelled', note: 'cancel once' });
//     expect(cancel1.status).toBe(200);
//     const afterCancel = await Product.findById(createdProductId);
//     expect(afterCancel!.variants[0].stock).toBe(1);
//     const cancel2 = await request(app).patch(`/api/v1/admin/orders/${orderId}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'cancelled', note: 'cancel twice' });
//     expect(cancel2.status).toBe(200);
//     const afterSecond = await Product.findById(createdProductId);
//     expect(afterSecond!.variants[0].stock).toBe(1);
//     const restores = await InventoryHistory.find({ order: orderId, adjustmentType: 'cancellation_restoration' });
//     expect(restores.length).toBe(1);
//   }, 30000);

// });
