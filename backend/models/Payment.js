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
      enum: ['UPI', 'CREDIT_CARD', 'DEBIT_CARD', 'NET_BANKING', 'COD'],
      required: true
    },
    transactionReference: {
      type: String,
      trim: true,
      default: ''
    },
    isDemo: {
      type: Boolean,
      default: false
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
      enum: ['PENDING', 'DEMO_PAID', 'PAID', 'FAILED', 'REFUNDED', 'pending', 'verified', 'failed', 'refunded'],
      default: 'PENDING'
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
paymentSchema.index({ transactionReference: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
