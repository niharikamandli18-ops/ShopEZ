const crypto = require('crypto');
const Razorpay = require('razorpay');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const Payment = require('../models/Payment');
const Seller = require('../models/Seller');
const Cart = require('../models/Cart');
const Coupon = require('../models/Coupon');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { restoreStockForOrderItems } = require('../services/inventoryService');
const { reverseOrderCommissions } = require('../services/orderLifecycleService');
const { createNotification, notifyAdmins } = require('../services/notificationService');

const isRazorpayConfigured = () =>
  Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

const isTestPaymentEnabled = () =>
  process.env.NODE_ENV !== 'production' && process.env.ENABLE_TEST_PAYMENT === 'true';

const getRazorpayClient = () => {
  if (!isRazorpayConfigured()) {
    throw new AppError('Razorpay credentials are not configured on the server.', 503);
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
};

const finalizeVerifiedOnlineOrder = async ({ order, payment, userId, gatewayPaymentId, signature, note, channelLabel }) => {
  payment.gatewayPaymentId = gatewayPaymentId;
  payment.gatewaySignature = signature;
  payment.status = 'verified';
  payment.verifiedAt = new Date();
  await payment.save();

  order.paymentStatus = 'paid';
  if (order.orderStatus === 'pending_payment') {
    order.orderStatus = 'placed';
    order.statusHistory.push({
      status: 'placed',
      note,
      updatedBy: userId
    });
  }
  await order.save();

  if (order.couponCode) {
    await Coupon.findOneAndUpdate({ code: order.couponCode }, { $inc: { usedCount: 1 } });
  }

  await Cart.findOneAndUpdate({ user: userId }, { items: [], couponCode: '' });

  await createNotification({
    userId,
    title: 'Payment Verified & Order Placed',
    message: `Payment of ₹${order.totalAmount} via ${channelLabel} verified for order ${order.orderNumber}.`,
    type: 'payment',
    link: `/orders/${order._id}`
  });

  const orderItems = await OrderItem.find({ order: order._id }).select('seller');
  const sellerIds = [...new Set(orderItems.map((i) => String(i.seller)))];
  const sellers = await Seller.find({ _id: { $in: sellerIds } }).select('user');
  for (const seller of sellers) {
    await createNotification({
      userId: seller.user,
      title: 'New Paid Order Received',
      message: `You received a new paid order (${order.orderNumber}).`,
      type: 'order',
      link: '/seller/orders'
    });
  }

  await notifyAdmins({
    title: 'Online Payment Verified',
    message: `Order ${order.orderNumber} paid via ${channelLabel} (₹${order.totalAmount}).`,
    type: 'payment',
    link: '/admin/orders'
  });
};

exports.getPaymentConfig = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    razorpayEnabled: isRazorpayConfigured(),
    razorpayKeyId: isRazorpayConfigured() ? process.env.RAZORPAY_KEY_ID : null,
    testPaymentEnabled: isTestPaymentEnabled()
  });
});

exports.createTestPaymentSession = asyncHandler(async (req, res) => {
  if (!isTestPaymentEnabled()) {
    throw new AppError('Test online payment mode is disabled.', 403);
  }

  const { orderId } = req.body;
  const order = await Order.findById(orderId);
  if (!order) throw new AppError('Order not found.', 404);
  if (String(order.customer) !== String(req.user._id)) {
    throw new AppError('Not authorized for this order.', 403);
  }
  if (order.paymentMethod !== 'ONLINE_TEST') {
    throw new AppError('Order is not configured for test online payment.', 400);
  }
  if (order.paymentStatus === 'paid') {
    throw new AppError('Order has already been paid.', 400);
  }

  const gatewayOrderId = `rzp_test_ord_${crypto.randomBytes(6).toString('hex')}`;
  const gatewayPaymentId = `rzp_test_pay_${crypto.randomBytes(6).toString('hex')}`;
  const challengeSignature = crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(`${gatewayOrderId}|${gatewayPaymentId}|${order._id}`)
    .digest('hex');

  await Payment.findOneAndUpdate(
    { order: order._id },
    { gatewayOrderId, status: 'pending' },
    { new: true }
  );

  res.json({
    success: true,
    gatewayOrderId,
    gatewayPaymentId,
    challengeSignature,
    amount: order.totalAmount,
    currency: 'INR',
    orderNumber: order.orderNumber
  });
});

exports.verifyTestPayment = asyncHandler(async (req, res) => {
  if (!isTestPaymentEnabled()) {
    throw new AppError('Test online payment mode is disabled.', 403);
  }

  const { orderId, gatewayOrderId, gatewayPaymentId, challengeSignature, paymentChannel = 'UPI' } = req.body;
  if (!gatewayOrderId || !gatewayPaymentId || !challengeSignature) {
    throw new AppError('Missing payment verification challenge parameters.', 400);
  }

  const order = await Order.findById(orderId);
  if (!order) throw new AppError('Order not found.', 404);
  if (String(order.customer) !== String(req.user._id)) {
    throw new AppError('Not authorized for this order.', 403);
  }

  const payment = await Payment.findOne({ order: order._id });
  if (!payment || payment.gatewayOrderId !== gatewayOrderId) {
    throw new AppError('Gateway order mismatch. Payment cannot be verified.', 400);
  }

  const expectedSignature = crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(`${gatewayOrderId}|${gatewayPaymentId}|${order._id}`)
    .digest('hex');

  const isValidSignature =
    expectedSignature.length === challengeSignature.length &&
    crypto.timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(challengeSignature));

  if (!isValidSignature) {
    payment.status = 'failed';
    await payment.save();
    order.paymentStatus = 'failed';
    await order.save();
    throw new AppError('Payment signature verification failed.', 400);
  }

  await finalizeVerifiedOnlineOrder({
    order,
    payment,
    userId: req.user._id,
    gatewayPaymentId,
    signature: challengeSignature,
    note: `Online payment verified via ${paymentChannel} (${gatewayPaymentId})`,
    channelLabel: `Razorpay Test (${paymentChannel})`
  });

  res.json({
    success: true,
    message: 'Online payment verified and order confirmed.',
    order,
    payment
  });
});

exports.createRazorpayOrder = asyncHandler(async (req, res) => {
  const { orderId } = req.body;
  const order = await Order.findById(orderId);
  if (!order) throw new AppError('Order not found.', 404);
  if (String(order.customer) !== String(req.user._id)) {
    throw new AppError('Not authorized for this order.', 403);
  }
  if (order.paymentMethod !== 'RAZORPAY') {
    throw new AppError('Order is not configured for Razorpay payment.', 400);
  }
  if (order.paymentStatus === 'paid') {
    throw new AppError('Order has already been paid.', 400);
  }

  const razorpay = getRazorpayClient();
  const rzpOrder = await razorpay.orders.create({
    amount: Math.round(order.totalAmount * 100),
    currency: 'INR',
    receipt: order.orderNumber,
    notes: {
      orderId: String(order._id),
      customerId: String(req.user._id)
    }
  });

  await Payment.findOneAndUpdate(
    { order: order._id },
    { gatewayOrderId: rzpOrder.id, status: 'pending' },
    { new: true }
  );

  res.json({
    success: true,
    razorpayOrderId: rzpOrder.id,
    amount: rzpOrder.amount,
    currency: rzpOrder.currency,
    keyId: process.env.RAZORPAY_KEY_ID,
    orderNumber: order.orderNumber
  });
});

exports.verifyRazorpayPayment = asyncHandler(async (req, res) => {
  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  if (!isRazorpayConfigured()) {
    throw new AppError('Razorpay credentials are not configured.', 503);
  }
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    throw new AppError('Missing Razorpay payment verification parameters.', 400);
  }

  const order = await Order.findById(orderId);
  if (!order) throw new AppError('Order not found.', 404);
  if (String(order.customer) !== String(req.user._id)) {
    throw new AppError('Not authorized for this order.', 403);
  }

  const payment = await Payment.findOne({ order: order._id });
  if (!payment || payment.gatewayOrderId !== razorpay_order_id) {
    throw new AppError('Gateway order mismatch. Payment cannot be verified.', 400);
  }

  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const isValidSignature =
    expectedSignature.length === razorpay_signature.length &&
    crypto.timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(razorpay_signature));

  if (!isValidSignature) {
    payment.status = 'failed';
    await payment.save();
    order.paymentStatus = 'failed';
    await order.save();
    throw new AppError('Payment signature verification failed. Order remains unpaid.', 400);
  }

  await finalizeVerifiedOnlineOrder({
    order,
    payment,
    userId: req.user._id,
    gatewayPaymentId: razorpay_payment_id,
    signature: razorpay_signature,
    note: `Razorpay payment verified (${razorpay_payment_id})`,
    channelLabel: 'Razorpay'
  });

  res.json({
    success: true,
    message: 'Payment verified and order confirmed.',
    order,
    payment
  });
});

exports.handlePaymentFailure = asyncHandler(async (req, res) => {
  const { orderId, reason = 'Payment failed or cancelled by user' } = req.body;
  const order = await Order.findById(orderId);
  if (!order) throw new AppError('Order not found.', 404);
  if (String(order.customer) !== String(req.user._id)) {
    throw new AppError('Not authorized.', 403);
  }

  if (order.paymentStatus === 'paid') {
    throw new AppError('Cannot mark an already paid order as failed.', 400);
  }

  const payment = await Payment.findOne({ order: order._id });
  if (payment) {
    payment.status = 'failed';
    await payment.save();
  }

  if (order.orderStatus === 'pending_payment') {
    const items = await OrderItem.find({ order: order._id });
    await restoreStockForOrderItems(items, req.user._id, order._id, 'release', reason);
    await OrderItem.updateMany({ order: order._id }, { sellerStatus: 'cancelled' });
    await reverseOrderCommissions(order._id);
    order.orderStatus = 'cancelled';
    order.cancelledAt = new Date();
    order.cancellationReason = reason;
  }

  order.paymentStatus = 'failed';
  order.statusHistory.push({
    status: order.orderStatus,
    note: reason,
    updatedBy: req.user._id
  });
  await order.save();

  await createNotification({
    userId: req.user._id,
    title: 'Payment Failed',
    message: `Payment failed for order ${order.orderNumber}. Reserved stock has been released.`,
    type: 'payment',
    link: `/orders/${order._id}`
  });

  res.json({ success: true, message: 'Payment failure recorded and stock released.', order });
});
