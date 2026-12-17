const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');

router.get('/methods', paymentController.getPaymentMethods);
router.get('/order/:orderId', protect, paymentController.getPaymentByOrder);

module.exports = router;
