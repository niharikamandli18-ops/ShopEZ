const crypto = require('crypto');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const Cart = require('../models/Cart');
const Address = require('../models/Address');
const Product = require('../models/Product');
const Payment = require('../models/Payment');
const Coupon = require('../models/Coupon');
const ReturnRequest = require('../models/ReturnRequest');
const DeliveryAssignment = require('../models/DeliveryAssignment');
const Seller = require('../models/Seller');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { reserveStockForItems, restoreStockForOrderItems } = require('../services/inventoryService');
const {
  generateOrderNumber,
  generateDeliveryOtp,
  calculateOrderTotals,
  createCommissionsForOrder,
  reverseOrderCommissions
} = require('../services/orderLifecycleService');
const { createNotification, notifyAdmins } = require('../services/notificationService');
const { generateOrderInvoicePdf } = require('../utils/invoiceGenerator');

const DEMO_ONLINE_METHODS = ['UPI', 'CREDIT_CARD', 'DEBIT_CARD', 'NET_BANKING'];
const ALL_PAYMENT_METHODS = [...DEMO_ONLINE_METHODS, 'COD'];

const generateDemoTransactionRef = (method) => {
  const prefix = method.replace('_', '').slice(0, 4).toUpperCase();
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DEMO-${prefix}-${ts}-${rand}`;
};

exports.createOrder = asyncHandler(async (req, res) => {
  const {
    addressId,
    shippingAddress: inlineAddress,
    paymentMethod = 'COD',
    couponCode,
    notes = '',
    idempotencyKey = null
  } = req.body;

  if (!ALL_PAYMENT_METHODS.includes(paymentMethod)) {
    throw new AppError(
      'Invalid payment method. Choose UPI, CREDIT_CARD, DEBIT_CARD, NET_BANKING, or COD.',
      400
    );
  }

  // Prevent duplicate order submissions using idempotency key
  const normalizedIdempotencyKey =
    idempotencyKey && String(idempotencyKey).trim() ? String(idempotencyKey).trim() : null;
  if (normalizedIdempotencyKey) {
    const existingOrder = await Order.findOne({
      customer: req.user._id,
      idempotencyKey: normalizedIdempotencyKey
    });
    if (existingOrder) {
      const [existingItems, existingPayment] = await Promise.all([
        OrderItem.find({ order: existingOrder._id }),
        Payment.findOne({ order: existingOrder._id })
      ]);
      return res.status(200).json({
        success: true,
        duplicatePrevented: true,
        message: 'Order already confirmed for this checkout session.',
        order: existingOrder,
        items: existingItems,
        payment: existingPayment
      });
    }
  }

  let resolvedAddress = null;
  if (addressId) {
    const addrDoc = await Address.findOne({ _id: addressId, user: req.user._id });
    if (!addrDoc) throw new AppError('Selected delivery address not found.', 404);
    resolvedAddress = {
      fullName: addrDoc.fullName,
      phone: addrDoc.phone,
      street: addrDoc.street,
      landmark: addrDoc.landmark || '',
      city: addrDoc.city,
      state: addrDoc.state,
      postalCode: addrDoc.postalCode,
      country: addrDoc.country || 'India'
    };
  } else if (inlineAddress && inlineAddress.street && inlineAddress.city && inlineAddress.postalCode) {
    resolvedAddress = {
      fullName: inlineAddress.fullName || req.user.name,
      phone: inlineAddress.phone || req.user.phone,
      street: inlineAddress.street,
      landmark: inlineAddress.landmark || '',
      city: inlineAddress.city,
      state: inlineAddress.state || '',
      postalCode: inlineAddress.postalCode,
      country: inlineAddress.country || 'India'
    };
  } else {
    throw new AppError('Please select or provide a valid delivery address.', 400);
  }

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart || !cart.items.length) {
    throw new AppError('Your cart is empty.', 400);
  }

  // Validate products and compute authoritative prices
  const stockReservationItems = [];
  const preparedItems = [];
  let subtotal = 0;

  for (const cartItem of cart.items) {
    const product = await Product.findOne({
      _id: cartItem.product,
      isActive: true,
      approvalStatus: 'approved'
    }).populate('seller', 'verificationStatus user businessName');

    if (!product) {
      throw new AppError('One or more products in your cart are no longer available.', 400);
    }
    if (!product.seller || product.seller.verificationStatus !== 'approved') {
      throw new AppError(`Seller for "${product.name}" is currently not active.`, 400);
    }

    let unitPrice =
      product.discountPrice !== null && product.discountPrice !== undefined && product.discountPrice < product.price
        ? product.discountPrice
        : product.price;

    if (cartItem.variantId && product.variants?.length) {
      const variant = product.variants.id(cartItem.variantId);
      if (!variant) {
        throw new AppError(`Selected variant for "${product.name}" is unavailable.`, 400);
      }
      if (variant.price !== undefined && variant.price !== null) {
        unitPrice = variant.price;
      }
    }

    const itemSubtotal = Number((unitPrice * cartItem.quantity).toFixed(2));
    subtotal += itemSubtotal;

    stockReservationItems.push({
      productId: product._id,
      variantId: cartItem.variantId || null,
      quantity: cartItem.quantity
    });

    preparedItems.push({
      product,
      variantId: cartItem.variantId || null,
      size: cartItem.size || '',
      color: cartItem.color || '',
      price: unitPrice,
      quantity: cartItem.quantity,
      subtotal: itemSubtotal
    });
  }

  const appliedCouponCode = couponCode !== undefined ? couponCode : cart.couponCode;
  const totals = await calculateOrderTotals(subtotal, appliedCouponCode);
  const { otp, hash } = generateDeliveryOtp();

  // Atomically reserve stock before creating order
  await reserveStockForItems(stockReservationItems, req.user._id);

  let order;
  try {
    const isDemoOnline = DEMO_ONLINE_METHODS.includes(paymentMethod);
    const transactionReference = isDemoOnline ? generateDemoTransactionRef(paymentMethod) : '';
    const paymentStatus = isDemoOnline ? 'DEMO_PAID' : 'PENDING';
    const orderStatus = 'CONFIRMED';

    order = await Order.create({
      orderNumber: generateOrderNumber(),
      customer: req.user._id,
      shippingAddress: resolvedAddress,
      paymentMethod,
      paymentStatus,
      transactionReference,
      idempotencyKey: normalizedIdempotencyKey,
      orderStatus,
      statusHistory: [
        {
          status: orderStatus,
          note: isDemoOnline
            ? `Demo payment verified (${paymentMethod}, Ref: ${transactionReference}) – No real money transferred`
            : 'Order confirmed with Cash on Delivery (Payment Pending)',
          updatedBy: req.user._id
        }
      ],
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      couponCode: totals.couponCode,
      deliveryCharge: totals.deliveryCharge,
      totalAmount: totals.totalAmount,
      deliveryOtpHash: hash,
      deliveryOtpPlain: otp,
      deliveryOtpExpiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      notes
    });

    const orderItemDocs = await OrderItem.insertMany(
      preparedItems.map((pi) => ({
        order: order._id,
        product: pi.product._id,
        seller: pi.product.seller._id,
        name: pi.product.name,
        image: pi.product.images?.[0]?.url || '',
        variantId: pi.variantId,
        size: pi.size,
        color: pi.color,
        price: pi.price,
        quantity: pi.quantity,
        subtotal: pi.subtotal
      }))
    );

    await createCommissionsForOrder(order._id, orderItemDocs);

    const paymentDoc = await Payment.create({
      order: order._id,
      user: req.user._id,
      method: paymentMethod,
      transactionReference,
      isDemo: isDemoOnline,
      amount: order.totalAmount,
      currency: 'INR',
      status: paymentStatus,
      verifiedAt: isDemoOnline ? new Date() : undefined
    });

    if (totals.coupon) {
      await Coupon.findByIdAndUpdate(totals.coupon._id, { $inc: { usedCount: 1 } });
    }
    cart.items = [];
    cart.couponCode = '';
    await cart.save();

    await createNotification({
      userId: req.user._id,
      title: isDemoOnline ? 'Demo Payment Successful & Order Confirmed' : 'COD Order Confirmed',
      message: isDemoOnline
        ? `Order ${order.orderNumber} confirmed (Demo Txn: ${transactionReference}, ₹${order.totalAmount}).`
        : `Your COD order ${order.orderNumber} (₹${order.totalAmount}) is confirmed.`,
      type: 'order',
      link: `/orders/${order._id}`
    });

    const notifiedSellers = new Set();
    for (const pi of preparedItems) {
      const sellerUserId = String(pi.product.seller.user);
      if (!notifiedSellers.has(sellerUserId)) {
        notifiedSellers.add(sellerUserId);
        await createNotification({
          userId: pi.product.seller.user,
          title: 'New Order Received',
          message: `You received a new order (${order.orderNumber}).`,
          type: 'order',
          link: '/seller/orders'
        });
      }
    }

    await notifyAdmins({
      title: isDemoOnline ? 'New Demo Paid Order' : 'New COD Order Confirmed',
      message: `Order ${order.orderNumber} (${paymentMethod}) confirmed for ₹${order.totalAmount}.`,
      type: 'order',
      link: '/admin/orders'
    });

    const items = await OrderItem.find({ order: order._id });
    res.status(201).json({
      success: true,
      message: isDemoOnline
        ? 'Demo payment successful! Order confirmed.'
        : 'Cash on Delivery order confirmed!',
      order,
      items,
      payment: paymentDoc
    });
  } catch (err) {
    // Rollback stock reservation if order creation fails
    await restoreStockForOrderItems(
      preparedItems.map((pi) => ({
        product: pi.product._id,
        variantId: pi.variantId,
        quantity: pi.quantity
      })),
      req.user._id,
      order?._id || null,
      'release',
      'Order creation rollback'
    );
    throw err;
  }
});

exports.getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ customer: req.user._id }).sort({ createdAt: -1 });
  const orderIds = orders.map((o) => o._id);
  const allItems = await OrderItem.find({ order: { $in: orderIds } });

  const itemsByOrder = {};
  allItems.forEach((item) => {
    const key = String(item.order);
    itemsByOrder[key] = itemsByOrder[key] || [];
    itemsByOrder[key].push(item);
  });

  const enriched = orders.map((o) => ({
    ...o.toObject(),
    items: itemsByOrder[String(o._id)] || []
  }));

  res.json({ success: true, orders: enriched });
});

exports.getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).select('+deliveryOtpPlain');
  if (!order) throw new AppError('Order not found.', 404);

  const isOwner = String(order.customer) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError('Not authorized to view this order.', 403);
  }

  const [items, payment, assignment, returnRequests] = await Promise.all([
    OrderItem.find({ order: order._id }).populate('seller', 'businessName'),
    Payment.findOne({ order: order._id }),
    DeliveryAssignment.findOne({ order: order._id, type: 'delivery' }).populate({
      path: 'deliveryPartner',
      populate: { path: 'user', select: 'name phone' }
    }),
    ReturnRequest.find({ order: order._id })
  ]);

  const orderObj = order.toObject();
  const showOtpToCustomer =
    isOwner && ['assigned', 'picked_up', 'out_for_delivery'].includes(order.orderStatus);
  if (!showOtpToCustomer) {
    delete orderObj.deliveryOtpPlain;
  } else {
    orderObj.deliveryOtp = orderObj.deliveryOtpPlain;
    delete orderObj.deliveryOtpPlain;
  }

  res.json({
    success: true,
    order: orderObj,
    items,
    payment,
    assignment,
    returnRequests
  });
});

exports.cancelOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found.', 404);

  const isOwner = String(order.customer) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError('Not authorized to cancel this order.', 403);
  }

  const cancellableStatuses = ['CONFIRMED', 'placed', 'confirmed', 'processing', 'packed'];
  if (!cancellableStatuses.includes(order.orderStatus)) {
    throw new AppError(
      `Order cannot be cancelled once it is '${order.orderStatus.replace(/_/g, ' ')}'.`,
      400
    );
  }

  const items = await OrderItem.find({ order: order._id });
  await restoreStockForOrderItems(items, req.user._id, order._id, 'release', 'Order cancelled');
  await OrderItem.updateMany({ order: order._id }, { sellerStatus: 'cancelled' });
  await reverseOrderCommissions(order._id);

  order.orderStatus = 'cancelled';
  order.cancelledAt = new Date();
  order.cancellationReason = req.body.reason || 'Cancelled by customer';
  order.statusHistory.push({
    status: 'cancelled',
    note: order.cancellationReason,
    updatedBy: req.user._id
  });

  const payment = await Payment.findOne({ order: order._id });
  if (payment) {
    if (['DEMO_PAID', 'PAID', 'verified'].includes(payment.status)) {
      payment.status = 'REFUNDED';
      payment.refundAmount = order.totalAmount;
      order.paymentStatus = 'REFUNDED';
    } else if (['PENDING', 'pending'].includes(payment.status)) {
      payment.status = 'FAILED';
      order.paymentStatus = 'FAILED';
    }
    await payment.save();
  }

  await order.save();

  await createNotification({
    userId: order.customer,
    title: 'Order Cancelled',
    message: `Order ${order.orderNumber} has been cancelled.`,
    type: 'order',
    link: `/orders/${order._id}`
  });

  const sellerIds = [...new Set(items.map((i) => String(i.seller)))];
  const sellers = await Seller.find({ _id: { $in: sellerIds } });
  for (const s of sellers) {
    await createNotification({
      userId: s.user,
      title: 'Order Cancelled',
      message: `Order ${order.orderNumber} was cancelled and stock restored.`,
      type: 'order',
      link: '/seller/orders'
    });
  }

  res.json({ success: true, message: 'Order cancelled and inventory restored.', order });
});

exports.requestReturn = asyncHandler(async (req, res) => {
  const { reason, description = '', orderItemId = null } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found.', 404);
  if (String(order.customer) !== String(req.user._id)) {
    throw new AppError('Not authorized to request a return for this order.', 403);
  }
  if (order.orderStatus !== 'delivered') {
    throw new AppError('Returns can only be requested for delivered orders.', 400);
  }

  const existing = await ReturnRequest.findOne({
    order: order._id,
    status: { $nin: ['rejected', 'refunded'] }
  });
  if (existing) {
    throw new AppError('A return request is already active for this order.', 400);
  }

  let sellerId = null;
  let refundAmount = order.totalAmount;

  if (orderItemId) {
    const item = await OrderItem.findOne({ _id: orderItemId, order: order._id });
    if (!item) throw new AppError('Order item not found.', 404);
    sellerId = item.seller;
    refundAmount = item.subtotal;
  } else {
    const firstItem = await OrderItem.findOne({ order: order._id });
    sellerId = firstItem ? firstItem.seller : null;
  }

  const returnReq = await ReturnRequest.create({
    order: order._id,
    orderItem: orderItemId,
    customer: req.user._id,
    seller: sellerId,
    reason,
    description,
    refundAmount
  });

  order.orderStatus = 'return_requested';
  order.statusHistory.push({
    status: 'return_requested',
    note: `Return requested: ${reason}`,
    updatedBy: req.user._id
  });
  await order.save();

  if (sellerId) {
    const seller = await Seller.findById(sellerId);
    if (seller) {
      await createNotification({
        userId: seller.user,
        title: 'Return Requested',
        message: `Customer requested a return for order ${order.orderNumber}.`,
        type: 'return',
        link: '/seller/orders'
      });
    }
  }

  await notifyAdmins({
    title: 'New Return Request',
    message: `Return requested for order ${order.orderNumber}.`,
    type: 'return',
    link: '/admin/orders'
  });

  res.status(201).json({
    success: true,
    message: 'Return request submitted successfully.',
    returnRequest: returnReq
  });
});

exports.downloadInvoice = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found.', 404);

  const isOwner = String(order.customer) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError('Not authorized to download this invoice.', 403);
  }

  const items = await OrderItem.find({ order: order._id });
  generateOrderInvoicePdf(order, items, res);
});
