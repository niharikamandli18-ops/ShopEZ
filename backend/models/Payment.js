const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    method: {
      type: String,
      enum: ['COD', 'RAZORPAY', 'ONLINE_TEST'],
      required: true
    },
    gatewayOrderId: {
      type: String,
      default: ''
    },
    gatewayPaymentId: {
      type: String,
      default: ''
    },
    gatewaySignature: {
      type: String,
      default: ''
    },
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    currency: {
      type: String,
      default: 'INR'
    },
    status: {
      type: String,
      enum: ['pending', 'verified', 'failed', 'refunded'],
      default: 'pending'
    },
    refundId: {
      type: String,
      default: ''
    },
    refundAmount: {
      type: Number,
      default: 0
    },
    verifiedAt: {
      type: Date
    }
  },
  { timestamps: true }
);

paymentSchema.index({ order: 1 });
paymentSchema.index({ gatewayOrderId: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
