const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.post('/', authorize('customer'), orderController.createOrder);
router.get('/', authorize('customer'), orderController.getMyOrders);
router.get('/:id', orderController.getOrderById);
router.get('/:id/invoice', orderController.downloadInvoice);
router.put('/:id/cancel', orderController.cancelOrder);
router.post('/:id/return', authorize('customer'), orderController.requestReturn);

module.exports = router;
