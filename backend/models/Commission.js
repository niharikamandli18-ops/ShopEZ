const mongoose = require('mongoose');

const commissionSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true
    },
    orderItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'OrderItem',
      required: true
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seller',
      required: true
    },
    grossAmount: {
      type: Number,
      required: true,
      min: 0
    },
    commissionRate: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },
    commissionAmount: {
      type: Number,
      required: true,
      min: 0
    },
    netAmount: {
      type: Number,
      required: true,
      min: 0
    },
    status: {
      type: String,
      enum: ['pending', 'settled', 'reversed'],
      default: 'pending'
    }
  },
  { timestamps: true }
);

commissionSchema.index({ seller: 1, status: 1 });
commissionSchema.index({ order: 1 });

module.exports = mongoose.model('Commission', commissionSchema);
