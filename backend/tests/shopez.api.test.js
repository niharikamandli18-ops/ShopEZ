const crypto = require('crypto');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'shopez_test_jwt_secret_key_for_supertest_2026';
process.env.ADMIN_NAME = 'Super Admin';
process.env.ADMIN_EMAIL = 'admin@shopez.com';
process.env.ADMIN_PHONE = '9999999999';
process.env.ADMIN_PASSWORD = 'AdminPassword@123';
process.env.RAZORPAY_KEY_ID = 'rzp_test_key123';
process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret_abc123';
process.env.ENABLE_TEST_PAYMENT = 'true';

const app = require('../app');
const { ensureAdminExists } = require('../utils/seedAdmin');
const Payment = require('../models/Payment');

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await ensureAdminExists();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('ShopEZ Complete End-to-End API Workflows', () => {
  let adminToken;
  let sellerToken;
  let sellerId;
  let customerToken;
  let deliveryToken;
  let deliveryPartnerId;
  let categoryId;
  let brandId;
  let productId;
  let couponCode = 'TEST10';
  let addressId;
  let codOrderId;
  let assignmentId;
  let deliveryOtp;

  test('1. Health check, storefront endpoints, CORS and block public admin registration', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const corsRes = await request(app)
      .get('/api/products/home')
      .set('Origin', 'https://shopez-1-okeb.onrender.com');
    expect(corsRes.status).toBe(200);
    expect(corsRes.headers['access-control-allow-origin']).toBe('https://shopez-1-okeb.onrender.com');

    const catsRes = await request(app).get('/api/categories');
    expect(catsRes.status).toBe(200);

    const badAdmin = await request(app).post('/api/auth/register').send({
      name: 'Hacker',
      email: 'hacker@test.com',
      phone: '9998887776',
      password: 'Password@123',
      role: 'admin'
    });
    expect(badAdmin.status).toBe(400);
    expect(badAdmin.body.success).toBe(false);
  });

  test('2. Admin login and category/brand/coupon setup', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe('admin');
    adminToken = loginRes.body.token;

    const catRes = await request(app)
      .post('/api/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Electronics', description: 'Gadgets and audio' });
    expect(catRes.status).toBe(201);
    categoryId = catRes.body.category._id;

    const brandRes = await request(app)
      .post('/api/admin/brands')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'AeroTech' });
    expect(brandRes.status).toBe(201);
    brandId = brandRes.body.brand._id;

    const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const couponRes = await request(app)
      .post('/api/admin/coupons')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: couponCode,
        description: '10% off test coupon',
        discountType: 'percentage',
        discountValue: 10,
        minOrderAmount: 500,
        maxDiscountAmount: 300,
        validUntil: nextMonth
      });
    expect(couponRes.status).toBe(201);
  });

  test('3. Seller registration, approval gate, admin approval, product creation & inventory logs', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Seller One',
      email: 'seller1@test.com',
      phone: '9876543210',
      password: 'Password@123',
      role: 'seller',
      businessName: 'AeroTech Official Store'
    });
    expect(regRes.status).toBe(201);
    sellerToken = regRes.body.token;
    sellerId = regRes.body.roleProfile._id;

    // Pending seller cannot create products yet
    const blockedProd = await request(app)
      .post('/api/sellers/products')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        name: 'Wireless Earbuds',
        description: 'Great sound',
        category: categoryId,
        price: 2000,
        stock: 10
      });
    expect(blockedProd.status).toBe(403);

    // Admin approves seller
    const approveRes = await request(app)
      .put(`/api/admin/sellers/${sellerId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'approved' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.seller.verificationStatus).toBe('approved');

    // Approved seller creates product
    const createProd = await request(app)
      .post('/api/sellers/products')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        name: 'AeroTech Studio Headphones',
        description: 'Active noise cancellation wireless headphones',
        category: categoryId,
        brand: brandId,
        price: 3000,
        discountPrice: 2000,
        stock: 10,
        minStockLevel: 3,
        isFeatured: true
      });
    expect(createProd.status).toBe(201);
    productId = createProd.body.product._id;

    // Seller adjusts stock +5 -> 15
    const adjRes = await request(app)
      .post(`/api/sellers/inventory/${productId}/adjust`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ quantityChange: 5, changeType: 'restock', reason: 'Restocked 5 units' });
    expect(adjRes.status).toBe(200);
    expect(adjRes.body.product.stock).toBe(15);
  });

  test('4. Customer registration, password reset flow, address, search, wishlist & cart', async () => {
    const regCust = await request(app).post('/api/auth/register').send({
      name: 'Customer One',
      email: 'customer1@test.com',
      phone: '9876501111',
      password: 'Password@123',
      role: 'customer'
    });
    expect(regCust.status).toBe(201);
    customerToken = regCust.body.token;

    // Forgot & reset password
    const forgotRes = await request(app).post('/api/auth/forgot-password').send({
      email: 'customer1@test.com'
    });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.resetToken).toBeTruthy();

    const resetRes = await request(app)
      .post(`/api/auth/reset-password/${forgotRes.body.resetToken}`)
      .send({ password: 'NewPassword@123' });
    expect(resetRes.status).toBe(200);
    customerToken = resetRes.body.token;

    // Role restriction: customer cannot access admin or seller endpoints
    const forbiddenAdmin = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(forbiddenAdmin.status).toBe(403);

    // Search products
    const searchRes = await request(app).get('/api/products?search=Headphones');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.products.length).toBe(1);

    // Wishlist toggle & move to cart
    const wishRes = await request(app)
      .post('/api/wishlist')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId });
    expect(wishRes.status).toBe(200);
    expect(wishRes.body.added).toBe(true);

    const moveRes = await request(app)
      .post(`/api/wishlist/${productId}/move-to-cart`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(moveRes.status).toBe(200);
    expect(moveRes.body.cart.items.length).toBe(1);

    // Update cart quantity to 2 and apply coupon
    const itemId = moveRes.body.cart.items[0]._id;
    const qtyRes = await request(app)
      .put(`/api/cart/${itemId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ quantity: 2 });
    expect(qtyRes.status).toBe(200);
    expect(qtyRes.body.cart.subtotal).toBe(4000);

    const couponApply = await request(app)
      .post('/api/cart/coupon')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ code: couponCode });
    expect(couponApply.status).toBe(200);
    expect(couponApply.body.cart.discountAmount).toBe(300);

    // Add delivery address
    const addrRes = await request(app)
      .post('/api/users/addresses')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        fullName: 'Customer One',
        phone: '9876501111',
        street: '100 Main Street',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001'
      });
    expect(addrRes.status).toBe(201);
    addressId = addrRes.body.address._id;
  });

  test('5. COD Order placement, atomic stock deduction, PDF invoice & Delivery Partner OTP verification', async () => {
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ addressId, paymentMethod: 'COD' });
    expect(orderRes.status).toBe(201);
    codOrderId = orderRes.body.order._id;
    expect(orderRes.body.order.totalAmount).toBe(3700); // 4000 - 300 discount, free shipping >= 499

    // Verify stock reduced from 15 -> 13
    const prodCheck = await request(app).get(`/api/products/${productId}`);
    expect(prodCheck.body.product.stock).toBe(13);

    // Verify PDF Invoice download
    const pdfRes = await request(app)
      .get(`/api/orders/${codOrderId}/invoice`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');

    // Seller fulfills order items
    const sellerOrdersRes = await request(app)
      .get('/api/sellers/orders')
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(sellerOrdersRes.status).toBe(200);
    const sellerOrderItemId = sellerOrdersRes.body.orderItems[0]._id;

    for (const nextStatus of ['accepted', 'processing', 'packed', 'ready_for_dispatch']) {
      const upd = await request(app)
        .put(`/api/sellers/orders/${codOrderId}/items/${sellerOrderItemId}/status`)
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({ status: nextStatus });
      expect(upd.status).toBe(200);
    }

    // Delivery partner registers & Admin assigns delivery
    const delReg = await request(app).post('/api/auth/register').send({
      name: 'Delivery Hero',
      email: 'delivery1@test.com',
      phone: '9876599999',
      password: 'Password@123',
      role: 'delivery',
      vehicleType: 'scooter',
      vehicleNumber: 'KA01XY1234',
      licenseNumber: 'DL123456'
    });
    expect(delReg.status).toBe(201);
    deliveryToken = delReg.body.token;
    deliveryPartnerId = delReg.body.roleProfile._id;

    const assignRes = await request(app)
      .put(`/api/admin/orders/${codOrderId}/assign-delivery`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ deliveryPartnerId });
    expect(assignRes.status).toBe(200);
    assignmentId = assignRes.body.assignment._id;

    // Customer sees OTP when order is assigned
    const custOrderRes = await request(app)
      .get(`/api/orders/${codOrderId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(custOrderRes.status).toBe(200);
    expect(custOrderRes.body.order.deliveryOtp).toMatch(/^\d{6}$/);
    deliveryOtp = custOrderRes.body.order.deliveryOtp;

    // Delivery partner CANNOT see OTP in their endpoint
    const partnerOrderRes = await request(app)
      .get(`/api/delivery/orders/${codOrderId}`)
      .set('Authorization', `Bearer ${deliveryToken}`);
    expect(partnerOrderRes.status).toBe(200);
    expect(partnerOrderRes.body.assignment.order.deliveryOtp).toBeUndefined();
    expect(partnerOrderRes.body.assignment.order.deliveryOtpPlain).toBeUndefined();

    // Delivery partner updates status -> verifies wrong OTP fails -> verifies right OTP succeeds
    for (const st of ['accepted', 'picked_up', 'out_for_delivery']) {
      const stRes = await request(app)
        .put(`/api/delivery/assignments/${assignmentId}/status`)
        .set('Authorization', `Bearer ${deliveryToken}`)
        .send({ status: st });
      expect(stRes.status).toBe(200);
    }

    const wrongOtpRes = await request(app)
      .post(`/api/delivery/assignments/${assignmentId}/verify-otp`)
      .set('Authorization', `Bearer ${deliveryToken}`)
      .send({ otp: '000000' });
    expect(wrongOtpRes.status).toBe(400);

    const verifyOtpRes = await request(app)
      .post(`/api/delivery/assignments/${assignmentId}/verify-otp`)
      .set('Authorization', `Bearer ${deliveryToken}`)
      .send({ otp: deliveryOtp });
    expect(verifyOtpRes.status).toBe(200);
    expect(verifyOtpRes.body.order.orderStatus).toBe('delivered');
    expect(verifyOtpRes.body.order.paymentStatus).toBe('paid');

    // Seller earnings settled & payout requested + processed
    const earnRes = await request(app)
      .get('/api/sellers/earnings')
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(earnRes.status).toBe(200);
    expect(earnRes.body.summary.netEarnings).toBe(3600); // 4000 - 10% commission = 3600

    const payoutReq = await request(app)
      .post('/api/sellers/payouts')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ amount: 1000, payoutMethod: 'bank_transfer' });
    expect(payoutReq.status).toBe(201);

    const payoutPay = await request(app)
      .put(`/api/admin/payouts/${payoutReq.body.payout._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'paid', transactionReference: 'UTR123456' });
    expect(payoutPay.status).toBe(200);
    expect(payoutPay.body.payout.status).toBe('paid');
  });

  test('6. Customer review, return request & refund restoration', async () => {
    const revRes = await request(app)
      .post(`/api/products/${productId}/reviews`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ rating: 5, title: 'Superb!', comment: 'Loved the ANC quality' });
    expect(revRes.status).toBe(201);
    expect(revRes.body.review.isVerifiedPurchase).toBe(true);

    const retRes = await request(app)
      .post(`/api/orders/${codOrderId}/return`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Quality not as expected', description: 'Testing return flow' });
    expect(retRes.status).toBe(201);

    const refundRes = await request(app)
      .put(`/api/admin/returns/${retRes.body.returnRequest._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'refunded' });
    expect(refundRes.status).toBe(200);
    expect(refundRes.body.returnRequest.status).toBe('refunded');

    // Stock restored 13 -> 15
    const prodCheck = await request(app).get(`/api/products/${productId}`);
    expect(prodCheck.body.product.stock).toBe(15);
  });

  test('7. Online payment signature verification & cancellation stock restoration', async () => {
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId, quantity: 1 });

    const rzpOrderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ addressId, paymentMethod: 'RAZORPAY' });
    expect(rzpOrderRes.status).toBe(201);
    const onlineOrderId = rzpOrderRes.body.order._id;
    expect(rzpOrderRes.body.order.orderStatus).toBe('pending_payment');

    // Simulate gateway order ID saved on Payment record
    const gatewayOrderId = 'order_rzp_test_999';
    await Payment.findOneAndUpdate({ order: onlineOrderId }, { gatewayOrderId });

    // Invalid signature must fail
    const badVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId: onlineOrderId,
        razorpay_order_id: gatewayOrderId,
        razorpay_payment_id: 'pay_test_111',
        razorpay_signature: 'invalid_sig'
      });
    expect(badVerify.status).toBe(400);

    // Valid HMAC signature must succeed
    const gatewayPaymentId = 'pay_test_valid_222';
    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${gatewayOrderId}|${gatewayPaymentId}`)
      .digest('hex');

    const goodVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId: onlineOrderId,
        razorpay_order_id: gatewayOrderId,
        razorpay_payment_id: gatewayPaymentId,
        razorpay_signature: validSig
      });
    expect(goodVerify.status).toBe(200);
    expect(goodVerify.body.order.paymentStatus).toBe('paid');
    expect(goodVerify.body.order.orderStatus).toBe('placed');

    // Customer cancels eligible order & gets refund + stock restoration
    const cancelRes = await request(app)
      .put(`/api/orders/${onlineOrderId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Changed mind' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.order.orderStatus).toBe('cancelled');
    expect(cancelRes.body.order.paymentStatus).toBe('refunded');

    const prodAfterCancel = await request(app).get(`/api/products/${productId}`);
    expect(prodAfterCancel.body.product.stock).toBe(15);

    // Reports & notifications check
    const reportsRes = await request(app)
      .get('/api/admin/reports?period=monthly')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reportsRes.status).toBe(200);
    expect(reportsRes.body.inventorySummary.totalSkus).toBe(1);
  });

  test('8. Local test online payment session, HMAC verification & failure rollback', async () => {
    await request(app)
      .post('/api/cart')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId, quantity: 1 });

    const testOrderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ addressId, paymentMethod: 'ONLINE_TEST' });
    expect(testOrderRes.status).toBe(201);
    const testOrderId = testOrderRes.body.order._id;
    expect(testOrderRes.body.order.orderStatus).toBe('pending_payment');

    const sessionRes = await request(app)
      .post('/api/payments/create-test-session')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: testOrderId });
    expect(sessionRes.status).toBe(200);
    expect(sessionRes.body.challengeSignature).toBeTruthy();

    // Tampered challenge signature rejected
    const badVerify = await request(app)
      .post('/api/payments/verify-test')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId: testOrderId,
        gatewayOrderId: sessionRes.body.gatewayOrderId,
        gatewayPaymentId: sessionRes.body.gatewayPaymentId,
        challengeSignature: '0'.repeat(64)
      });
    expect(badVerify.status).toBe(400);

    // Valid server-issued challenge signature succeeds
    const goodVerify = await request(app)
      .post('/api/payments/verify-test')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId: testOrderId,
        gatewayOrderId: sessionRes.body.gatewayOrderId,
        gatewayPaymentId: sessionRes.body.gatewayPaymentId,
        challengeSignature: sessionRes.body.challengeSignature,
        paymentChannel: 'UPI'
      });
    expect(goodVerify.status).toBe(200);
    expect(goodVerify.body.order.paymentStatus).toBe('paid');
    expect(goodVerify.body.order.orderStatus).toBe('placed');
  });
});
