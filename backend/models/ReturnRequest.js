const mongoose = require('mongoose');

const returnRequestSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true
    },
    orderItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'OrderItem',
      default: null
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seller',
      default: null
    },
    reason: {
      type: String,
      required: [true, 'Return reason is required'],
      trim: true
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    status: {
      type: String,
      enum: ['requested', 'approved', 'rejected', 'pickup_assigned', 'picked_up', 'received', 'refunded'],
      default: 'requested'
    },
    refundAmount: {
      type: Number,
      required: true,
      min: 0
    },
    pickupPartner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryPartner',
      default: null
    },
    adminNote: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { timestamps: true }
);

returnRequestSchema.index({ order: 1, customer: 1 });
returnRequestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('ReturnRequest', returnRequestSchema);
