const express = require('express');
const router = express.Router();
const catalogController = require('../controllers/catalogController');
const { validateAndComputeCoupon } = require('../services/orderLifecycleService');
const asyncHandler = require('../utils/asyncHandler');

router.get('/categories', catalogController.getCategories);
router.get('/brands', catalogController.getBrands);
router.get('/banners', catalogController.getBanners);
router.get('/coupons/offers', catalogController.getPublicOffers);
router.post(
  '/coupons/validate',
  asyncHandler(async (req, res) => {
    const { code, subtotal = 0 } = req.body;
    const result = await validateAndComputeCoupon(code, Number(subtotal));
    res.json({
      success: true,
      coupon: result.coupon,
      discountAmount: result.discountAmount
    });
  })
);

module.exports = router;
