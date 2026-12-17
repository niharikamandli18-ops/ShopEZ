const crypto = require('crypto');
const Coupon = require('../models/Coupon');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const Commission = require('../models/Commission');
const Seller = require('../models/Seller');
const AppError = require('../utils/AppError');
const { getSettings } = require('./settingsService');

const generateOrderNumber = () => {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SEZ-${datePart}-${randPart}`;
};

const generateDeliveryOtp = () => {
  const otp = String(crypto.randomInt(100000, 999999));
  const hash = crypto.createHash('sha256').update(otp).digest('hex');
  return { otp, hash };
};

const validateAndComputeCoupon = async (couponCode, subtotal) => {
  if (!couponCode || !couponCode.trim()) {
    return { coupon: null, discountAmount: 0 };
  }

  const normalized = couponCode.trim().toUpperCase();
  const coupon = await Coupon.findOne({ code: normalized, isActive: true });
  if (!coupon) {
    throw new AppError('Invalid or inactive coupon code.', 400);
  }

  const now = new Date();
  if (coupon.validFrom && now < coupon.validFrom) {
    throw new AppError('This coupon is not active yet.', 400);
  }
  if (coupon.validUntil && now > coupon.validUntil) {
    throw new AppError('This coupon has expired.', 400);
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    throw new AppError('This coupon has reached its usage limit.', 400);
  }
  if (subtotal < coupon.minOrderAmount) {
    throw new AppError(`Minimum order amount of ₹${coupon.minOrderAmount} required for this coupon.`, 400);
  }

  let discountAmount = 0;
  if (coupon.discountType === 'percentage') {
    discountAmount = (subtotal * coupon.discountValue) / 100;
    if (coupon.maxDiscountAmount !== null && discountAmount > coupon.maxDiscountAmount) {
      discountAmount = coupon.maxDiscountAmount;
    }
  } else {
    discountAmount = coupon.discountValue;
  }

  discountAmount = Math.min(Number(discountAmount.toFixed(2)), subtotal);
  return { coupon, discountAmount };
};

const calculateOrderTotals = async (subtotal, couponCode = '') => {
  const settings = await getSettings();
  const { coupon, discountAmount } = await validateAndComputeCoupon(couponCode, subtotal);
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const deliveryCharge =
    discountedSubtotal >= settings.freeDeliveryThreshold || discountedSubtotal === 0
      ? 0
      : settings.deliveryCharge;
  const totalAmount = Number((discountedSubtotal + deliveryCharge).toFixed(2));

  return {
    subtotal: Number(subtotal.toFixed(2)),
    discountAmount,
    couponCode: coupon ? coupon.code : '',
    coupon,
    deliveryCharge,
    totalAmount,
    settings
  };
};

const createCommissionsForOrder = async (orderId, orderItems) => {
  const settings = await getSettings();
  const created = [];

  for (const item of orderItems) {
    const seller = await Seller.findById(item.seller);
    const rate =
      seller && seller.commissionRateOverride !== null && seller.commissionRateOverride !== undefined
        ? seller.commissionRateOverride
        : settings.defaultCommissionRate;

    const grossAmount = item.subtotal;
    const commissionAmount = Number(((grossAmount * rate) / 100).toFixed(2));
    const netAmount = Number((grossAmount - commissionAmount).toFixed(2));

    item.commissionRate = rate;
    item.commissionAmount = commissionAmount;
    item.sellerEarning = netAmount;
    await item.save();

    const commissionDoc = await Commission.create({
      order: orderId,
      orderItem: item._id,
      seller: item.seller,
      grossAmount,
      commissionRate: rate,
      commissionAmount,
      netAmount,
      status: 'pending'
    });
    created.push(commissionDoc);
  }

  return created;
};

const settleOrderCommissions = async (orderId) => {
  const commissions = await Commission.find({ order: orderId, status: 'pending' });
  for (const comm of commissions) {
    comm.status = 'settled';
    await comm.save();

    await Seller.findByIdAndUpdate(comm.seller, {
      $inc: {
        totalSales: comm.grossAmount,
        totalEarnings: comm.netAmount,
        pendingPayout: comm.netAmount
      }
    });
  }
};

const reverseOrderCommissions = async (orderId) => {
  const commissions = await Commission.find({ order: orderId, status: { $in: ['pending', 'settled'] } });
  for (const comm of commissions) {
    const wasSettled = comm.status === 'settled';
    comm.status = 'reversed';
    await comm.save();

    if (wasSettled) {
      await Seller.findByIdAndUpdate(comm.seller, {
        $inc: {
          totalSales: -comm.grossAmount,
          totalEarnings: -comm.netAmount,
          pendingPayout: -comm.netAmount
        }
      });
    }
  }
};

const syncOrderAggregateStatus = async (orderId) => {
  const items = await OrderItem.find({ order: orderId });
  if (!items.length) return null;
  const order = await Order.findById(orderId);
  if (!order) return null;

  const statuses = items.map((i) => i.sellerStatus);
  if (statuses.every((s) => s === 'ready_for_dispatch')) {
    order.orderStatus = 'ready_for_dispatch';
  } else if (statuses.some((s) => s === 'packed')) {
    order.orderStatus = 'packed';
  } else if (statuses.some((s) => s === 'processing')) {
    order.orderStatus = 'processing';
  } else if (statuses.some((s) => s === 'accepted')) {
    order.orderStatus = 'confirmed';
  }
  await order.save();
  return order;
};

module.exports = {
  generateOrderNumber,
  generateDeliveryOtp,
  validateAndComputeCoupon,
  calculateOrderTotals,
  createCommissionsForOrder,
  settleOrderCommissions,
  reverseOrderCommissions,
  syncOrderAggregateStatus
};
