const express = require('express');
const router = express.Router();
const deliveryController = require('../controllers/deliveryController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('delivery'));

router.get('/dashboard', deliveryController.getDashboard);
router.put('/availability', deliveryController.updateAvailability);
router.get('/assignments', deliveryController.getAssignments);
router.get('/orders/:orderId', deliveryController.getAssignedOrderDetails);
router.put('/assignments/:id/status', deliveryController.updateAssignmentStatus);
router.post('/assignments/:id/verify-otp', deliveryController.verifyDeliveryOtp);

module.exports = router;
