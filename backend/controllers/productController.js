const Product = require('../models/Product');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const Banner = require('../models/Banner');
const Coupon = require('../models/Coupon');
const Review = require('../models/Review');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

exports.getHomeData = asyncHandler(async (req, res) => {
  const baseFilter = { isActive: true, approvalStatus: 'approved' };
  const now = new Date();

  const [featured, trending, bestSelling, newArrivals, categories, banners, offers] = await Promise.all([
    Product.find({ ...baseFilter, isFeatured: true })
      .populate('category', 'name slug')
      .populate('brand', 'name slug')
      .sort({ createdAt: -1 })
      .limit(8),
    Product.find({ ...baseFilter, isTrending: true })
      .populate('category', 'name slug')
      .populate('brand', 'name slug')
      .sort({ soldCount: -1, ratingAverage: -1 })
      .limit(8),
    Product.find(baseFilter)
      .populate('category', 'name slug')
      .populate('brand', 'name slug')
      .sort({ soldCount: -1 })
      .limit(8),
    Product.find(baseFilter)
      .populate('category', 'name slug')
      .populate('brand', 'name slug')
      .sort({ createdAt: -1 })
      .limit(8),
    Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }),
    Banner.find({
      isActive: true,
      $and: [
        { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: null }, { endDate: { $gte: now } }] }
      ]
    }).sort({ displayOrder: 1 }),
    Coupon.find({ isActive: true, validUntil: { $gte: now } })
      .select('code description discountType discountValue minOrderAmount maxDiscountAmount validUntil')
      .limit(4)
  ]);

  res.json({
    success: true,
    featured,
    trending,
    bestSelling,
    newArrivals,
    categories,
    banners,
    offers
  });
});

exports.getProducts = asyncHandler(async (req, res) => {
  const {
    search,
    category,
    brand,
    minPrice,
    maxPrice,
    minRating,
    featured,
    trending,
    inStock,
    sort = 'newest',
    page = 1,
    limit = 12
  } = req.query;

  const filter = { isActive: true, approvalStatus: 'approved' };

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ name: regex }, { shortDescription: regex }, { description: regex }, { tags: regex }];
  }

  if (category) {
    if (/^[0-9a-fA-F]{24}$/.test(category)) {
      filter.category = category;
    } else {
      const catDoc = await Category.findOne({ slug: category.toLowerCase() });
      if (catDoc) filter.category = catDoc._id;
      else filter.category = null;
    }
  }

  if (brand) {
    if (/^[0-9a-fA-F]{24}$/.test(brand)) {
      filter.brand = brand;
    } else {
      const brandDoc = await Brand.findOne({ slug: brand.toLowerCase() });
      if (brandDoc) filter.brand = brandDoc._id;
      else filter.brand = null;
    }
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    const priceCond = {};
    if (minPrice !== undefined && minPrice !== '') priceCond.$gte = Number(minPrice);
    if (maxPrice !== undefined && maxPrice !== '') priceCond.$lte = Number(maxPrice);
    filter.$and = filter.$and || [];
    filter.$and.push({
      $or: [
        { discountPrice: { ...priceCond, $ne: null } },
        { discountPrice: null, price: priceCond }
      ]
    });
  }

  if (minRating !== undefined && minRating !== '') {
    filter.ratingAverage = { $gte: Number(minRating) };
  }

  if (featured === 'true') filter.isFeatured = true;
  if (trending === 'true') filter.isTrending = true;
  if (inStock === 'true') filter.stock = { $gt: 0 };

  const sortMap = {
    newest: { createdAt: -1 },
    price_asc: { discountPrice: 1, price: 1 },
    price_desc: { discountPrice: -1, price: -1 },
    popularity: { soldCount: -1, ratingAverage: -1 },
    rating: { ratingAverage: -1, ratingCount: -1 }
  };
  const sortOption = sortMap[sort] || sortMap.newest;

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.min(48, Math.max(1, Number(limit)));
  const skip = (pageNum - 1) * limitNum;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .populate('brand', 'name slug')
      .populate('seller', 'businessName verificationStatus')
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum),
    Product.countDocuments(filter)
  ]);

  res.json({
    success: true,
    products,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum)
    }
  });
});

exports.getProductById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = /^[0-9a-fA-F]{24}$/.test(id) ? { _id: id } : { slug: id };

  const product = await Product.findOne({ ...query, isActive: true, approvalStatus: 'approved' })
    .populate('category', 'name slug')
    .populate('brand', 'name slug')
    .populate('seller', 'businessName verificationStatus');

  if (!product) {
    throw new AppError('Product not found.', 404);
  }

  const [reviews, relatedProducts] = await Promise.all([
    Review.find({ product: product._id })
      .populate('user', 'name avatar')
      .sort({ createdAt: -1 })
      .limit(20),
    Product.find({
      _id: { $ne: product._id },
      category: product.category?._id,
      isActive: true,
      approvalStatus: 'approved'
    })
      .populate('category', 'name slug')
      .populate('brand', 'name slug')
      .limit(4)
  ]);

  res.json({
    success: true,
    product,
    reviews,
    relatedProducts
  });
});

exports.getProductReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ product: req.params.id })
    .populate('user', 'name avatar')
    .sort({ createdAt: -1 });
  res.json({ success: true, reviews });
});

exports.addProductReview = asyncHandler(async (req, res) => {
  const { rating, title, comment } = req.body;
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError('Product not found.', 404);

  const deliveredOrders = await Order.find({ customer: req.user._id, orderStatus: 'delivered' }).select('_id');
  const orderIds = deliveredOrders.map((o) => o._id);
  const matchingItem = orderIds.length
    ? await OrderItem.findOne({ order: { $in: orderIds }, product: product._id })
    : null;

  const existing = await Review.findOne({ product: product._id, user: req.user._id });
  let review;
  if (existing) {
    existing.rating = Number(rating);
    existing.title = title || existing.title;
    existing.comment = comment;
    if (matchingItem) existing.isVerifiedPurchase = true;
    review = await existing.save();
  } else {
    review = await Review.create({
      product: product._id,
      user: req.user._id,
      order: matchingItem ? matchingItem.order : null,
      rating: Number(rating),
      title: title || '',
      comment,
      isVerifiedPurchase: Boolean(matchingItem)
    });
  }

  const stats = await Review.aggregate([
    { $match: { product: product._id } },
    {
      $group: {
        _id: '$product',
        avgRating: { $avg: '$rating' },
        count: { $sum: 1 }
      }
    }
  ]);

  product.ratingAverage = stats[0] ? Number(stats[0].avgRating.toFixed(2)) : 0;
  product.ratingCount = stats[0] ? stats[0].count : 0;
  await product.save();

  const populated = await Review.findById(review._id).populate('user', 'name avatar');
  res.status(201).json({
    success: true,
    message: 'Review submitted successfully.',
    review: populated,
    ratingAverage: product.ratingAverage,
    ratingCount: product.ratingCount
  });
});
