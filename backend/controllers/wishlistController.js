const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { buildCartResponse } = require('./cartController');

const getOrCreateWishlist = async (userId) => {
  let wishlist = await Wishlist.findOne({ user: userId });
  if (!wishlist) {
    wishlist = await Wishlist.create({ user: userId, products: [] });
  }
  return wishlist;
};

exports.getWishlist = asyncHandler(async (req, res) => {
  const wishlist = await getOrCreateWishlist(req.user._id);
  await wishlist.populate({
    path: 'products',
    match: { isActive: true },
    populate: [
      { path: 'category', select: 'name slug' },
      { path: 'brand', select: 'name slug' }
    ]
  });
  res.json({ success: true, products: wishlist.products.filter(Boolean) });
});

exports.toggleWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) throw new AppError('Product not found.', 404);

  const wishlist = await getOrCreateWishlist(req.user._id);
  const exists = wishlist.products.some((id) => String(id) === String(productId));

  if (exists) {
    wishlist.products = wishlist.products.filter((id) => String(id) !== String(productId));
  } else {
    wishlist.products.push(product._id);
  }
  await wishlist.save();

  await wishlist.populate({
    path: 'products',
    match: { isActive: true },
    populate: [
      { path: 'category', select: 'name slug' },
      { path: 'brand', select: 'name slug' }
    ]
  });

  res.json({
    success: true,
    added: !exists,
    message: !exists ? 'Added to wishlist.' : 'Removed from wishlist.',
    products: wishlist.products.filter(Boolean)
  });
});

exports.removeFromWishlist = asyncHandler(async (req, res) => {
  const wishlist = await getOrCreateWishlist(req.user._id);
  wishlist.products = wishlist.products.filter((id) => String(id) !== req.params.productId);
  await wishlist.save();

  await wishlist.populate({
    path: 'products',
    match: { isActive: true }
  });

  res.json({
    success: true,
    message: 'Removed from wishlist.',
    products: wishlist.products.filter(Boolean)
  });
});

exports.moveToCart = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const product = await Product.findOne({ _id: productId, isActive: true, approvalStatus: 'approved' });
  if (!product) throw new AppError('Product not found.', 404);
  if (product.stock < 1) throw new AppError('Product is currently out of stock.', 400);

  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) cart = await Cart.create({ user: req.user._id, items: [] });

  const existing = cart.items.find((i) => String(i.product) === String(productId) && !i.variantId);
  if (existing) {
    if (existing.quantity + 1 > product.stock) {
      throw new AppError(`Maximum available stock is ${product.stock}.`, 400);
    }
    existing.quantity += 1;
  } else {
    cart.items.push({ product: product._id, quantity: 1 });
  }
  await cart.save();

  const wishlist = await getOrCreateWishlist(req.user._id);
  wishlist.products = wishlist.products.filter((id) => String(id) !== String(productId));
  await wishlist.save();

  const cartSummary = await buildCartResponse(cart);
  res.json({
    success: true,
    message: 'Moved to cart.',
    cart: cartSummary,
    products: wishlist.products
  });
});
