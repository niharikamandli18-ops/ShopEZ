const Payment = require('../models/Payment');
const Order = require('../models/Order');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const SUPPORTED_PAYMENT_METHODS = [
  {
    code: 'UPI',
    label: 'UPI Payment',
    type: 'demo',
    description: 'Pay instantly using demo UPI mode (no real money transferred)'
  },
  {
    code: 'CREDIT_CARD',
    label: 'Credit Card',
    type: 'demo',
    description: 'Simulated Credit Card checkout (no CVV or real money transferred)'
  },
  {
    code: 'DEBIT_CARD',
    label: 'Debit Card',
    type: 'demo',
    description: 'Simulated Debit Card checkout (no PIN/CVV or real money transferred)'
  },
  {
    code: 'NET_BANKING',
    label: 'Net Banking',
    type: 'demo',
    description: 'Simulated Net Banking checkout (no password or real money transferred)'
  },
  {
    code: 'COD',
    label: 'Cash on Delivery (COD)',
    type: 'cod',
    description: 'Pay in cash when your order is delivered'
  }
];

exports.getPaymentMethods = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    demoNotice: 'DEMO PAYMENT – NO REAL MONEY TRANSFERRED',
    methods: SUPPORTED_PAYMENT_METHODS
  });
});

exports.getPaymentByOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.orderId);
  if (!order) throw new AppError('Order not found.', 404);

  const isOwner = String(order.customer) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError('Not authorized to view this payment.', 403);
  }

  const payment = await Payment.findOne({ order: order._id });
  res.json({ success: true, payment });
});
