const mongoose = require('mongoose');

const payoutSchema = new mongoose.Schema(
  {
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seller',
      required: true
    },
    amount: {
      type: Number,
      required: true,
      min: [1, 'Payout amount must be positive']
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'paid', 'rejected'],
      default: 'pending'
    },
    transactionReference: {
      type: String,
      trim: true,
      default: ''
    },
    payoutMethod: {
      type: String,
      enum: ['bank_transfer', 'upi'],
      default: 'bank_transfer'
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    },
    processedAt: {
      type: Date
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

payoutSchema.index({ seller: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Payout', payoutSchema);
