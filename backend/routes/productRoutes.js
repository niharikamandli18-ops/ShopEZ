const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { protect, authorize } = require('../middleware/auth');

router.get('/home', productController.getHomeData);
router.get('/', productController.getProducts);
router.get('/:id', productController.getProductById);
router.get('/:id/reviews', productController.getProductReviews);
router.post('/:id/reviews', protect, authorize('customer', 'admin'), productController.addProductReview);

module.exports = router;
