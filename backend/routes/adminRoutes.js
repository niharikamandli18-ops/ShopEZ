const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

router.get('/dashboard', adminController.getDashboard);

router.get('/users', adminController.getUsers);
router.put('/users/:id', adminController.updateUser);

router.get('/sellers', adminController.getSellers);
router.put('/sellers/:id/status', adminController.updateSellerStatus);

router.get('/delivery-partners', adminController.getDeliveryPartners);
router.put('/delivery-partners/:id', adminController.updateDeliveryPartner);

router.get('/products', adminController.getAdminProducts);
router.put('/products/:id', adminController.updateAdminProduct);
router.delete('/products/:id', adminController.deleteAdminProduct);

router.get('/categories', adminController.getCategoriesAdmin);
router.post('/categories', adminController.createCategory);
router.put('/categories/:id', adminController.updateCategory);
router.delete('/categories/:id', adminController.deleteCategory);

router.get('/brands', adminController.getBrandsAdmin);
router.post('/brands', adminController.createBrand);
router.put('/brands/:id', adminController.updateBrand);
router.delete('/brands/:id', adminController.deleteBrand);

router.get('/orders', adminController.getOrders);
router.put('/orders/:id/assign-delivery', adminController.assignDeliveryPartner);
router.put('/orders/:id/status', adminController.updateOrderStatusAdmin);

router.get('/inventory', adminController.getInventoryAdmin);

router.get('/returns', adminController.getReturnsAdmin);
router.put('/returns/:id', adminController.updateReturnAdmin);

router.get('/commissions', adminController.getCommissions);
router.get('/payouts', adminController.getPayouts);
router.put('/payouts/:id', adminController.processPayout);
router.get('/payments', adminController.getPaymentsAdmin);

router.get('/banners', adminController.getBannersAdmin);
router.post('/banners', adminController.createBanner);
router.put('/banners/:id', adminController.updateBanner);
router.delete('/banners/:id', adminController.deleteBanner);

router.get('/coupons', adminController.getCouponsAdmin);
router.post('/coupons', adminController.createCoupon);
router.put('/coupons/:id', adminController.updateCoupon);
router.delete('/coupons/:id', adminController.deleteCoupon);

router.get('/settings', adminController.getSettingsAdmin);
router.put('/settings', adminController.updateSettingsAdmin);

router.post('/notifications/broadcast', adminController.broadcastNotification);
router.get('/reports', adminController.getReports);

module.exports = router;
