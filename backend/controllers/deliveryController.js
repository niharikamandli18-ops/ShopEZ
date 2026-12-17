const crypto = require('crypto');
const DeliveryAssignment = require('../models/DeliveryAssignment');
const DeliveryPartner = require('../models/DeliveryPartner');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const Payment = require('../models/Payment');
const ReturnRequest = require('../models/ReturnRequest');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { settleOrderCommissions } = require('../services/orderLifecycleService');
const { createNotification, notifyAdmins } = require('../services/notificationService');

exports.getDashboard = asyncHandler(async (req, res) => {
  const partner = req.deliveryPartner;
  if (!partner) throw new AppError('Delivery partner profile not found.', 404);

  const [pendingCount, completedCount, returnPickupsCount, recentAssignments] = await Promise.all([
    DeliveryAssignment.countDocuments({
      deliveryPartner: partner._id,
      type: 'delivery',
      status: { $in: ['assigned', 'accepted', 'picked_up', 'out_for_delivery'] }
    }),
    DeliveryAssignment.countDocuments({
      deliveryPartner: partner._id,
      type: 'delivery',
      status: 'delivered'
    }),
    DeliveryAssignment.countDocuments({
      deliveryPartner: partner._id,
      type: 'return_pickup',
      status: { $in: ['assigned', 'accepted', 'picked_up'] }
    }),
    DeliveryAssignment.find({ deliveryPartner: partner._id })
      .populate({
        path: 'order',
        select: 'orderNumber shippingAddress totalAmount paymentMethod paymentStatus orderStatus createdAt',
        populate: { path: 'customer', select: 'name phone' }
      })
      .sort({ createdAt: -1 })
      .limit(10)
  ]);

  res.json({
    success: true,
    partner,
    stats: {
      pendingDeliveries: pendingCount,
      completedDeliveries: completedCount,
      returnPickups: returnPickupsCount,
      totalEarnings: partner.totalEarnings,
      isAvailable: partner.isAvailable
    },
    recentAssignments
  });
});

exports.updateAvailability = asyncHandler(async (req, res) => {
  const partner = await DeliveryPartner.findOne({ user: req.user._id });
  if (!partner) throw new AppError('Delivery partner profile not found.', 404);

  const { isAvailable, vehicleType, vehicleNumber, licenseNumber, serviceAreas } = req.body;
  if (isAvailable !== undefined) partner.isAvailable = Boolean(isAvailable);
  if (vehicleType) partner.vehicleType = vehicleType;
  if (vehicleNumber !== undefined) partner.vehicleNumber = vehicleNumber;
  if (licenseNumber !== undefined) partner.licenseNumber = licenseNumber;
  if (serviceAreas !== undefined) partner.serviceAreas = serviceAreas;

  await partner.save();
  res.json({ success: true, message: 'Delivery partner profile updated.', partner });
});

exports.getAssignments = asyncHandler(async (req, res) => {
  const { type, status } = req.query;
  const filter = { deliveryPartner: req.deliveryPartner._id };
  if (type) filter.type = type;
  if (status === 'pending') {
    filter.status = { $in: ['assigned', 'accepted', 'picked_up', 'out_for_delivery'] };
  } else if (status === 'completed') {
    filter.status = 'delivered';
  } else if (status) {
    filter.status = status;
  }

  const assignments = await DeliveryAssignment.find(filter)
    .populate({
      path: 'order',
      select: 'orderNumber shippingAddress totalAmount paymentMethod paymentStatus orderStatus createdAt',
      populate: { path: 'customer', select: 'name phone' }
    })
    .populate('returnRequest')
    .sort({ createdAt: -1 });

  res.json({ success: true, assignments });
});

exports.getAssignedOrderDetails = asyncHandler(async (req, res) => {
  const assignment = await DeliveryAssignment.findOne({
    order: req.params.orderId,
    deliveryPartner: req.deliveryPartner._id
  }).populate({
    path: 'order',
    select: 'orderNumber shippingAddress totalAmount paymentMethod paymentStatus orderStatus statusHistory createdAt',
    populate: { path: 'customer', select: 'name phone' }
  });

  if (!assignment) {
    throw new AppError('You are not assigned to this delivery order.', 403);
  }

  const items = await OrderItem.find({ order: req.params.orderId }).select('name quantity price size color image');
  res.json({ success: true, assignment, items });
});

exports.updateAssignmentStatus = asyncHandler(async (req, res) => {
  const { status, notes = '' } = req.body;
  const assignment = await DeliveryAssignment.findOne({
    _id: req.params.id,
    deliveryPartner: req.deliveryPartner._id
  });

  if (!assignment) {
    throw new AppError('Delivery assignment not found or not assigned to you.', 404);
  }

  const allowedTransitions = ['accepted', 'picked_up', 'out_for_delivery'];
  if (assignment.type === 'return_pickup') {
    allowedTransitions.push('delivered');
  }
  if (!allowedTransitions.includes(status)) {
    throw new AppError(
      'Invalid status transition. Final delivery completion requires customer OTP verification.',
      400
    );
  }

  assignment.status = status;
  if (notes) assignment.notes = notes;
  await assignment.save();

  const order = await Order.findById(assignment.order);
  if (order && assignment.type === 'delivery') {
    if (status === 'picked_up' || status === 'out_for_delivery') {
      order.orderStatus = status;
    }
    order.statusHistory.push({
      status: order.orderStatus,
      note: `Delivery partner marked order as ${status.replace(/_/g, ' ')}`,
      updatedBy: req.user._id
    });
    await order.save();

    await createNotification({
      userId: order.customer,
      title: 'Delivery Update',
      message: `Your order ${order.orderNumber} is now ${status.replace(/_/g, ' ')}.`,
      type: 'delivery',
      link: `/orders/${order._id}`
    });
  } else if (assignment.type === 'return_pickup' && assignment.returnRequest) {
    const ret = await ReturnRequest.findById(assignment.returnRequest);
    if (ret && status === 'picked_up') {
      ret.status = 'picked_up';
      await ret.save();
    } else if (ret && status === 'delivered') {
      ret.status = 'received';
      await ret.save();
    }
  }

  res.json({ success: true, message: `Status updated to ${status.replace(/_/g, ' ')}.`, assignment });
});

exports.verifyDeliveryOtp = asyncHandler(async (req, res) => {
  const { otp } = req.body;
  if (!otp || !String(otp).trim()) {
    throw new AppError('Delivery OTP is required.', 400);
  }

  const assignment = await DeliveryAssignment.findOne({
    _id: req.params.id,
    deliveryPartner: req.deliveryPartner._id,
    type: 'delivery'
  });

  if (!assignment) {
    throw new AppError('Delivery assignment not found or not assigned to you.', 404);
  }
  if (assignment.status === 'delivered') {
    throw new AppError('This delivery has already been completed.', 400);
  }

  const order = await Order.findById(assignment.order).select(
    '+deliveryOtpHash +deliveryOtpExpiresAt +otpAttempts'
  );
  if (!order) throw new AppError('Order not found.', 404);

  if (order.deliveryOtpExpiresAt && Date.now() > order.deliveryOtpExpiresAt.getTime()) {
    throw new AppError('Delivery OTP has expired.', 400);
  }
  if (order.otpAttempts >= 5) {
    throw new AppError('Maximum OTP verification attempts exceeded. Contact administrator.', 429);
  }

  const providedHash = crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
  if (!order.deliveryOtpHash || providedHash !== order.deliveryOtpHash) {
    order.otpAttempts = (order.otpAttempts || 0) + 1;
    await order.save();
    throw new AppError('Invalid delivery OTP.', 400);
  }

  assignment.status = 'delivered';
  assignment.otpVerifiedAt = new Date();
  await assignment.save();

  order.orderStatus = 'delivered';
  order.deliveredAt = new Date();
  if (order.paymentMethod === 'COD') {
    order.paymentStatus = 'paid';
    await Payment.findOneAndUpdate(
      { order: order._id },
      { status: 'verified', verifiedAt: new Date() }
    );
  }
  order.statusHistory.push({
    status: 'delivered',
    note: 'Order delivered and verified via customer OTP',
    updatedBy: req.user._id
  });
  await order.save();

  await settleOrderCommissions(order._id);

  await DeliveryPartner.findByIdAndUpdate(req.deliveryPartner._id, {
    $inc: {
      totalDeliveries: 1,
      activeDeliveriesCount: -1,
      totalEarnings: assignment.deliveryFee || 40
    }
  });

  await createNotification({
    userId: order.customer,
    title: 'Order Delivered',
    message: `Your order ${order.orderNumber} has been delivered!`,
    type: 'delivery',
    link: `/orders/${order._id}`
  });

  await notifyAdmins({
    title: 'Order Delivered',
    message: `Order ${order.orderNumber} was delivered and OTP verified.`,
    type: 'delivery',
    link: '/admin/orders'
  });

  res.json({
    success: true,
    message: 'OTP verified. Order marked as delivered and seller earnings settled.',
    assignment,
    order
  });
});
