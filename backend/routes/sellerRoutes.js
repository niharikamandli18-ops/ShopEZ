const express = require('express');
const router = express.Router();
const sellerController = require('../controllers/sellerController');
const { protect, authorize, requireApprovedSeller } = require('../middleware/auth');
const upload = require('../middleware/upload');
const validate = require('../middleware/validate');
const { productValidator } = require('../validators/productValidators');

router.use(protect, authorize('seller'));

router.get('/profile', sellerController.getProfile);
router.put('/profile', sellerController.updateProfile);
router.get('/dashboard', sellerController.getDashboard);

// Operations requiring admin approval of seller account
router.get('/products', requireApprovedSeller, sellerController.getSellerProducts);
router.post(
  '/products',
  requireApprovedSeller,
  upload.array('images', 6),
  productValidator,
  validate,
  sellerController.createProduct
);
router.put(
  '/products/:id',
  requireApprovedSeller,
  upload.array('images', 6),
  sellerController.updateProduct
);
router.delete('/products/:id', requireApprovedSeller, sellerController.deleteProduct);

router.get('/inventory', requireApprovedSeller, sellerController.getInventory);
router.post('/inventory/:productId/adjust', requireApprovedSeller, sellerController.adjustInventory);

router.get('/orders', requireApprovedSeller, sellerController.getSellerOrders);
router.put(
  '/orders/:orderId/items/:itemId/status',
  requireApprovedSeller,
  sellerController.updateSellerOrderItemStatus
);

router.get('/returns', requireApprovedSeller, sellerController.getSellerReturns);
router.put('/returns/:id', requireApprovedSeller, sellerController.updateSellerReturn);

router.get('/earnings', requireApprovedSeller, sellerController.getEarnings);
router.post('/payouts', requireApprovedSeller, sellerController.requestPayout);

module.exports = router;
