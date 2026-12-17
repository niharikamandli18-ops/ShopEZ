const mongoose = require('mongoose');

const platformSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true
    },
    platformName: {
      type: String,
      default: 'ShopEZ'
    },
    supportEmail: {
      type: String,
      default: 'support@shopez.com'
    },
    defaultCommissionRate: {
      type: Number,
      default: 10,
      min: 0,
      max: 50
    },
    deliveryCharge: {
      type: Number,
      default: 49,
      min: 0
    },
    freeDeliveryThreshold: {
      type: Number,
      default: 499,
      min: 0
    },
    deliveryPartnerPayoutPerOrder: {
      type: Number,
      default: 40,
      min: 0
    },
    promotionalBannerText: {
      type: String,
      default: 'Free delivery on orders above ₹499! Use code WELCOME10 for 10% off.'
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('PlatformSettings', platformSettingsSchema);
