const Category = require('../models/Category');
const Brand = require('../models/Brand');
const Banner = require('../models/Banner');
const Coupon = require('../models/Coupon');
const asyncHandler = require('../utils/asyncHandler');
const { getSettings } = require('../services/settingsService');

exports.getCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 });
  res.json({ success: true, categories });
});

exports.getBrands = asyncHandler(async (req, res) => {
  const brands = await Brand.find({ isActive: true }).sort({ name: 1 });
  res.json({ success: true, brands });
});

exports.getBanners = asyncHandler(async (req, res) => {
  const now = new Date();
  const banners = await Banner.find({
    isActive: true,
    $and: [
      { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
      { $or: [{ endDate: null }, { endDate: { $gte: now } }] }
    ]
  }).sort({ displayOrder: 1, createdAt: -1 });
  res.json({ success: true, banners });
});

exports.getPublicOffers = asyncHandler(async (req, res) => {
  const now = new Date();
  const coupons = await Coupon.find({
    isActive: true,
    validUntil: { $gte: now }
  })
    .select('code description discountType discountValue minOrderAmount maxDiscountAmount validUntil')
    .sort({ createdAt: -1 })
    .limit(6);
  const settings = await getSettings();
  res.json({ success: true, coupons, settings });
});
