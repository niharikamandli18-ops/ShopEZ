const mongoose = require('mongoose');

const deliveryPartnerSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true
    },
    vehicleType: {
      type: String,
      enum: ['bike', 'scooter', 'car', 'van'],
      default: 'bike'
    },
    vehicleNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: ''
    },
    licenseNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: ''
    },
    serviceAreas: [
      {
        type: String,
        trim: true
      }
    ],
    isAvailable: {
      type: Boolean,
      default: true
    },
    isVerified: {
      type: Boolean,
      default: true
    },
    totalDeliveries: {
      type: Number,
      default: 0
    },
    activeDeliveriesCount: {
      type: Number,
      default: 0
    },
    totalEarnings: {
      type: Number,
      default: 0
    }
  },
  { timestamps: true }
);

deliveryPartnerSchema.index({ isAvailable: 1, isVerified: 1 });

module.exports = mongoose.model('DeliveryPartner', deliveryPartnerSchema);
