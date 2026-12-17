const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seller',
      required: true
    },
    name: {
      type: String,
      required: true
    },
    image: {
      type: String,
      default: ''
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },
    size: { type: String, default: '' },
    color: { type: String, default: '' },
    price: {
      type: Number,
      required: true,
      min: 0
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0
    },
    sellerStatus: {
      type: String,
      enum: ['pending', 'accepted', 'processing', 'packed', 'ready_for_dispatch', 'cancelled', 'returned'],
      default: 'pending'
    },
    commissionRate: {
      type: Number,
      default: 10
    },
    commissionAmount: {
      type: Number,
      default: 0
    },
    sellerEarning: {
      type: Number,
      default: 0
    }
  },
  { timestamps: true }
);

orderItemSchema.index({ order: 1 });
orderItemSchema.index({ seller: 1, createdAt: -1 });

module.exports = mongoose.model('OrderItem', orderItemSchema);
