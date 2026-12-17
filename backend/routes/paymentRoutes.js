const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');

router.get('/config', paymentController.getPaymentConfig);
router.post('/create-razorpay-order', protect, authorize('customer'), paymentController.createRazorpayOrder);
router.post('/verify', protect, authorize('customer'), paymentController.verifyRazorpayPayment);
router.post('/create-test-session', protect, authorize('customer'), paymentController.createTestPaymentSession);
router.post('/verify-test', protect, authorize('customer'), paymentController.verifyTestPayment);
router.post('/fail', protect, authorize('customer'), paymentController.handlePaymentFailure);

module.exports = router;
