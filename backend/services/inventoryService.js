const Product = require('../models/Product');
const Seller = require('../models/Seller');
const InventoryLog = require('../models/InventoryLog');
const AppError = require('../utils/AppError');
const { createNotification, notifyAdmins } = require('./notificationService');

const checkAndSendStockAlerts = async (product) => {
  if (!product) return;
  const seller = await Seller.findById(product.seller).select('user businessName');
  if (product.stock === 0) {
    if (seller?.user) {
      await createNotification({
        userId: seller.user,
        title: 'Out of Stock Alert',
        message: `"${product.name}" (SKU: ${product.sku}) is now out of stock.`,
        type: 'inventory',
        link: '/seller/inventory'
      });
    }
    await notifyAdmins({
      title: 'Out of Stock Alert',
      message: `Product "${product.name}" is out of stock.`,
      type: 'inventory',
      link: '/admin/inventory'
    });
  } else if (product.stock <= product.minStockLevel) {
    if (seller?.user) {
      await createNotification({
        userId: seller.user,
        title: 'Low Stock Alert',
        message: `"${product.name}" has only ${product.stock} unit(s) left (minimum: ${product.minStockLevel}).`,
        type: 'inventory',
        link: '/seller/inventory'
      });
    }
    await notifyAdmins({
      title: 'Low Stock Alert',
      message: `Product "${product.name}" is low on stock (${product.stock} left).`,
      type: 'inventory',
      link: '/admin/inventory'
    });
  }
};

const reserveStockForItems = async (items, userId, orderId = null) => {
  const decremented = [];

  try {
    for (const item of items) {
      const qty = Number(item.quantity);
      let updatedProduct;

      if (item.variantId) {
        updatedProduct = await Product.findOneAndUpdate(
          {
            _id: item.productId,
            isActive: true,
            approvalStatus: 'approved',
            stock: { $gte: qty },
            variants: {
              $elemMatch: {
                _id: item.variantId,
                stock: { $gte: qty }
              }
            }
          },
          {
            $inc: {
              stock: -qty,
              'variants.$.stock': -qty,
              soldCount: qty
            }
          },
          { new: true }
        );
      } else {
        updatedProduct = await Product.findOneAndUpdate(
          {
            _id: item.productId,
            isActive: true,
            approvalStatus: 'approved',
            stock: { $gte: qty }
          },
          {
            $inc: {
              stock: -qty,
              soldCount: qty
            }
          },
          { new: true }
        );
      }

      if (!updatedProduct) {
        const existing = await Product.findById(item.productId).select('name stock');
        const label = existing ? existing.name : 'Selected product';
        throw new AppError(
          `Insufficient stock for "${label}". Available: ${existing ? existing.stock : 0}.`,
          400
        );
      }

      const previousStock = updatedProduct.stock + qty;
      decremented.push({
        productId: updatedProduct._id,
        sellerId: updatedProduct.seller,
        variantId: item.variantId || null,
        qty,
        previousStock,
        newStock: updatedProduct.stock,
        product: updatedProduct
      });
    }

    // Log inventory movements & stock alerts
    for (const entry of decremented) {
      await InventoryLog.create({
        product: entry.productId,
        seller: entry.sellerId,
        changeType: 'sale',
        quantityChange: -entry.qty,
        previousStock: entry.previousStock,
        newStock: entry.newStock,
        reason: 'Order stock deduction',
        referenceOrder: orderId,
        performedBy: userId
      });
      await checkAndSendStockAlerts(entry.product);
    }

    return decremented;
  } catch (error) {
    // Rollback any decrements done before the failure
    for (const entry of decremented) {
      if (entry.variantId) {
        await Product.updateOne(
          { _id: entry.productId, 'variants._id': entry.variantId },
          {
            $inc: {
              stock: entry.qty,
              'variants.$.stock': entry.qty,
              soldCount: -entry.qty
            }
          }
        );
      } else {
        await Product.updateOne(
          { _id: entry.productId },
          {
            $inc: {
              stock: entry.qty,
              soldCount: -entry.qty
            }
          }
        );
      }
    }
    throw error;
  }
};

const restoreStockForOrderItems = async (orderItems, userId, orderId, changeType = 'release', reason = 'Order cancelled') => {
  for (const item of orderItems) {
    const qty = Number(item.quantity);
    let updatedProduct;

    if (item.variantId) {
      updatedProduct = await Product.findOneAndUpdate(
        { _id: item.product, 'variants._id': item.variantId },
        {
          $inc: {
            stock: qty,
            'variants.$.stock': qty,
            soldCount: -qty
          }
        },
        { new: true }
      );
    }

    if (!updatedProduct) {
      updatedProduct = await Product.findByIdAndUpdate(
        item.product,
        {
          $inc: {
            stock: qty,
            soldCount: -qty
          }
        },
        { new: true }
      );
    }

    if (updatedProduct) {
      if (updatedProduct.soldCount < 0) {
        updatedProduct.soldCount = 0;
        await updatedProduct.save();
      }
      await InventoryLog.create({
        product: updatedProduct._id,
        seller: updatedProduct.seller,
        changeType,
        quantityChange: qty,
        previousStock: updatedProduct.stock - qty,
        newStock: updatedProduct.stock,
        reason,
        referenceOrder: orderId,
        performedBy: userId
      });
    }
  }
};

const adjustProductStock = async ({ product, quantityChange, changeType, reason, userId }) => {
  const previousStock = product.stock;
  const newStock = previousStock + Number(quantityChange);
  if (newStock < 0) {
    throw new AppError('Stock cannot become negative.', 400);
  }
  product.stock = newStock;
  await product.save();

  await InventoryLog.create({
    product: product._id,
    seller: product.seller,
    changeType,
    quantityChange: Number(quantityChange),
    previousStock,
    newStock,
    reason: reason || 'Manual stock adjustment',
    performedBy: userId
  });

  await checkAndSendStockAlerts(product);
  return product;
};

module.exports = {
  reserveStockForItems,
  restoreStockForOrderItems,
  adjustProductStock,
  checkAndSendStockAlerts
};
