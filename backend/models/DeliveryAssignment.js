const mongoose = require('mongoose');

const deliveryAssignmentSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true
    },
    returnRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ReturnRequest',
      default: null
    },
    type: {
      type: String,
      enum: ['delivery', 'return_pickup'],
      default: 'delivery'
    },
    deliveryPartner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryPartner',
      required: true
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    status: {
      type: String,
      enum: ['assigned', 'accepted', 'picked_up', 'out_for_delivery', 'delivered', 'failed', 'cancelled'],
      default: 'assigned'
    },
    otpVerifiedAt: {
      type: Date
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    },
    deliveryFee: {
      type: Number,
      default: 40,
      min: 0
    }
  },
  { timestamps: true }
);

deliveryAssignmentSchema.index({ deliveryPartner: 1, status: 1, createdAt: -1 });
deliveryAssignmentSchema.index({ order: 1, type: 1 });

module.exports = mongoose.model('DeliveryAssignment', deliveryAssignmentSchema);
