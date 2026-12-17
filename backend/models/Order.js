const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    shippingAddress: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      street: { type: String, required: true },
      landmark: { type: String, default: '' },
      city: { type: String, required: true },
      state: { type: String, required: true },
      postalCode: { type: String, required: true },
      country: { type: String, default: 'India' }
    },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'CREDIT_CARD', 'DEBIT_CARD', 'NET_BANKING', 'COD'],
      required: true
    },
    paymentStatus: {
      type: String,
      enum: ['PENDING', 'DEMO_PAID', 'PAID', 'FAILED', 'REFUNDED', 'pending', 'paid', 'failed', 'refunded'],
      default: 'PENDING'
    },
    transactionReference: {
      type: String,
      trim: true,
      default: ''
    },
    idempotencyKey: {
      type: String,
      trim: true,
      default: null
    },
    orderStatus: {
      type: String,
      enum: [
        'CONFIRMED',
        'placed',
        'confirmed',
        'processing',
        'packed',
        'ready_for_dispatch',
        'assigned',
        'picked_up',
        'out_for_delivery',
        'delivered',
        'cancelled',
        'return_requested',
        'returned'
      ],
      default: 'CONFIRMED'
    },
    statusHistory: [
      {
        status: { type: String, required: true },
        note: { type: String, default: '' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        timestamp: { type: Date, default: Date.now }
      }
    ],
    subtotal: {
      type: Number,
      required: true,
      min: 0
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0
    },
    couponCode: {
      type: String,
      default: ''
    },
    deliveryCharge: {
      type: Number,
      default: 0,
      min: 0
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0
    },
    deliveryOtpHash: {
      type: String,
      select: false
    },
    deliveryOtpPlain: {
      type: String,
      select: false
    },
    deliveryOtpExpiresAt: {
      type: Date,
      select: false
    },
    otpAttempts: {
      type: Number,
      default: 0,
      select: false
    },
    deliveredAt: {
      type: Date
    },
    cancelledAt: {
      type: Date
    },
    cancellationReason: {
      type: String,
      default: ''
    },
    notes: {
      type: String,
      default: ''
    }
  },
  { timestamps: true }
);

orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index(
  { customer: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('Order', orderSchema);
