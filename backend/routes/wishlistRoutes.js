const express = require('express');
const router = express.Router();
const wishlistController = require('../controllers/wishlistController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/', wishlistController.getWishlist);
router.post('/', wishlistController.toggleWishlist);
router.post('/:productId/move-to-cart', wishlistController.moveToCart);
router.delete('/:productId', wishlistController.removeFromWishlist);

module.exports = router;
