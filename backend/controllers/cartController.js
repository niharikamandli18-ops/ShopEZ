const Cart = require('../models/Cart');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { calculateOrderTotals, validateAndComputeCoupon } = require('../services/orderLifecycleService');

const buildCartResponse = async (cart) => {
  if (!cart) {
    return {
      items: [],
      couponCode: '',
      subtotal: 0,
      discountAmount: 0,
      deliveryCharge: 0,
      totalAmount: 0,
      hasStockIssues: false
    };
  }

  await cart.populate({
    path: 'items.product',
    select: 'name slug price discountPrice stock images variants isActive approvalStatus seller'
  });

  // Remove orphaned items whose products were deleted
  const validItems = cart.items.filter((item) => item.product && item.product.isActive);
  if (validItems.length !== cart.items.length) {
    cart.items = validItems;
    await cart.save();
  }

  let subtotal = 0;
  let hasStockIssues = false;

  const formattedItems = validItems.map((item) => {
    const product = item.product;
    let unitPrice =
      product.discountPrice !== null && product.discountPrice !== undefined && product.discountPrice < product.price
        ? product.discountPrice
        : product.price;
    let availableStock = product.stock;

    if (item.variantId && product.variants?.length) {
      const variant = product.variants.id(item.variantId);
      if (variant) {
        if (variant.price !== undefined && variant.price !== null) unitPrice = variant.price;
        availableStock = Math.min(product.stock, variant.stock);
      }
    }

    const inStock = availableStock >= item.quantity;
    if (!inStock) hasStockIssues = true;
    const itemTotal = Number((unitPrice * item.quantity).toFixed(2));
    subtotal += itemTotal;

    return {
      _id: item._id,
      product: {
        _id: product._id,
        name: product.name,
        slug: product.slug,
        price: product.price,
        discountPrice: product.discountPrice,
        images: product.images,
        stock: product.stock
      },
      variantId: item.variantId,
      size: item.size,
      color: item.color,
      quantity: item.quantity,
      unitPrice,
      itemTotal,
      availableStock,
      inStock
    };
  });

  let totals;
  try {
    totals = await calculateOrderTotals(subtotal, cart.couponCode);
  } catch (err) {
    cart.couponCode = '';
    await cart.save();
    totals = await calculateOrderTotals(subtotal, '');
  }

  return {
    items: formattedItems,
    couponCode: totals.couponCode,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    deliveryCharge: totals.deliveryCharge,
    totalAmount: totals.totalAmount,
    freeDeliveryThreshold: totals.settings.freeDeliveryThreshold,
    hasStockIssues
  };
};

exports.getCart = asyncHandler(async (req, res) => {
  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    cart = await Cart.create({ user: req.user._id, items: [] });
  }
  const summary = await buildCartResponse(cart);
  res.json({ success: true, cart: summary });
});

exports.addToCart = asyncHandler(async (req, res) => {
  const { productId, variantId = null, size = '', color = '', quantity = 1 } = req.body;
  const qty = Math.max(1, Number(quantity));

  const product = await Product.findOne({ _id: productId, isActive: true, approvalStatus: 'approved' });
  if (!product) {
    throw new AppError('Product not found or unavailable.', 404);
  }

  let availableStock = product.stock;
  let resolvedSize = size;
  let resolvedColor = color;

  if (variantId && product.variants?.length) {
    const variant = product.variants.id(variantId);
    if (!variant) throw new AppError('Selected variant not found.', 404);
    availableStock = Math.min(product.stock, variant.stock);
    resolvedSize = variant.size || resolvedSize;
    resolvedColor = variant.color || resolvedColor;
  }

  if (availableStock < qty) {
    throw new AppError(`Only ${availableStock} unit(s) available in stock.`, 400);
  }

  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    cart = await Cart.create({ user: req.user._id, items: [] });
  }

  const existingItem = cart.items.find(
    (i) =>
      String(i.product) === String(productId) &&
      String(i.variantId || '') === String(variantId || '') &&
      i.size === resolvedSize &&
      i.color === resolvedColor
  );

  if (existingItem) {
    const newQty = existingItem.quantity + qty;
    if (newQty > availableStock) {
      throw new AppError(`Cannot add more. Maximum available stock is ${availableStock}.`, 400);
    }
    existingItem.quantity = newQty;
  } else {
    cart.items.push({
      product: product._id,
      variantId: variantId || null,
      size: resolvedSize,
      color: resolvedColor,
      quantity: qty
    });
  }

  await cart.save();
  const summary = await buildCartResponse(cart);
  res.status(201).json({ success: true, message: 'Added to cart.', cart: summary });
});

exports.updateCartItem = asyncHandler(async (req, res) => {
  const { quantity } = req.body;
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    throw new AppError('Quantity must be at least 1.', 400);
  }

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) throw new AppError('Cart not found.', 404);

  const item = cart.items.id(req.params.itemId);
  if (!item) throw new AppError('Cart item not found.', 404);

  const product = await Product.findById(item.product);
  if (!product || !product.isActive) {
    throw new AppError('Product is no longer available.', 400);
  }

  let availableStock = product.stock;
  if (item.variantId && product.variants?.length) {
    const variant = product.variants.id(item.variantId);
    if (variant) availableStock = Math.min(product.stock, variant.stock);
  }

  if (qty > availableStock) {
    throw new AppError(`Only ${availableStock} unit(s) available in stock.`, 400);
  }

  item.quantity = qty;
  await cart.save();

  const summary = await buildCartResponse(cart);
  res.json({ success: true, message: 'Cart updated.', cart: summary });
});

exports.removeCartItem = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) throw new AppError('Cart not found.', 404);

  cart.items = cart.items.filter((item) => String(item._id) !== req.params.itemId);
  await cart.save();

  const summary = await buildCartResponse(cart);
  res.json({ success: true, message: 'Item removed from cart.', cart: summary });
});

exports.clearCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id });
  if (cart) {
    cart.items = [];
    cart.couponCode = '';
    await cart.save();
  }
  const summary = await buildCartResponse(cart);
  res.json({ success: true, message: 'Cart cleared.', cart: summary });
});

exports.applyCoupon = asyncHandler(async (req, res) => {
  const { code } = req.body;
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart || !cart.items.length) {
    throw new AppError('Your cart is empty.', 400);
  }

  const currentSummary = await buildCartResponse(cart);
  await validateAndComputeCoupon(code, currentSummary.subtotal);

  cart.couponCode = code.trim().toUpperCase();
  await cart.save();

  const summary = await buildCartResponse(cart);
  res.json({ success: true, message: `Coupon ${cart.couponCode} applied.`, cart: summary });
});

exports.removeCoupon = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id });
  if (cart) {
    cart.couponCode = '';
    await cart.save();
  }
  const summary = await buildCartResponse(cart);
  res.json({ success: true, message: 'Coupon removed.', cart: summary });
});

module.exports.buildCartResponse = buildCartResponse;
