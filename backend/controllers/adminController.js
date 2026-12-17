const User = require('../models/User');
const Seller = require('../models/Seller');
const DeliveryPartner = require('../models/DeliveryPartner');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const Payment = require('../models/Payment');
const InventoryLog = require('../models/InventoryLog');
const Commission = require('../models/Commission');
const Payout = require('../models/Payout');
const ReturnRequest = require('../models/ReturnRequest');
const Banner = require('../models/Banner');
const Coupon = require('../models/Coupon');
const DeliveryAssignment = require('../models/DeliveryAssignment');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { slugify } = require('../utils/slugify');
const { getSettings } = require('../services/settingsService');
const { createNotification } = require('../services/notificationService');
const { restoreStockForOrderItems } = require('../services/inventoryService');
const { reverseOrderCommissions } = require('../services/orderLifecycleService');

exports.getDashboard = asyncHandler(async (req, res) => {
  const [
    totalCustomers,
    totalSellers,
    pendingSellers,
    totalDeliveryPartners,
    totalProducts,
    totalOrders,
    pendingOrders,
    totalReturns,
    lowStockCount,
    revenueAgg,
    monthlyRevenueAgg,
    recentOrders,
    recentUsers
  ] = await Promise.all([
    User.countDocuments({ role: 'customer' }),
    Seller.countDocuments(),
    Seller.countDocuments({ verificationStatus: 'pending' }),
    DeliveryPartner.countDocuments(),
    Product.countDocuments({ isActive: true }),
    Order.countDocuments(),
    Order.countDocuments({
      orderStatus: { $in: ['CONFIRMED', 'placed', 'confirmed', 'processing', 'packed', 'ready_for_dispatch'] }
    }),
    ReturnRequest.countDocuments(),
    Product.countDocuments({ isActive: true, $expr: { $lte: ['$stock', '$minStockLevel'] } }),
    Order.aggregate([
      { $match: { orderStatus: { $ne: 'cancelled' } } },
      { $group: { _id: null, totalRevenue: { $sum: '$totalAmount' } } }
    ]),
    Order.aggregate([
      { $match: { orderStatus: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
          revenue: { $sum: '$totalAmount' },
          orders: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 12 }
    ]),
    Order.find()
      .populate('customer', 'name email')
      .sort({ createdAt: -1 })
      .limit(8),
    User.find().select('name email role createdAt').sort({ createdAt: -1 }).limit(6)
  ]);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const revenueChart = monthlyRevenueAgg.map((m) => ({
    period: `${monthNames[m._id.month - 1]} ${m._id.year}`,
    revenue: Number(m.revenue.toFixed(2)),
    orders: m.orders
  }));

  res.json({
    success: true,
    stats: {
      totalCustomers,
      totalSellers,
      pendingSellers,
      totalDeliveryPartners,
      totalProducts,
      totalOrders,
      totalRevenue: Number((revenueAgg[0]?.totalRevenue || 0).toFixed(2)),
      pendingOrders,
      totalReturns,
      lowStockCount
    },
    revenueChart,
    recentOrders,
    recentUsers
  });
});

// USER MANAGEMENT
exports.getUsers = asyncHandler(async (req, res) => {
  const { role, search, isActive } = req.query;
  const filter = {};
  if (role) filter.role = role;
  if (isActive !== undefined && isActive !== '') filter.isActive = isActive === 'true';
  if (search && search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const users = await User.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json({ success: true, users });
});

exports.updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found.', 404);

  if (String(user._id) === String(req.user._id) && req.body.isActive === false) {
    throw new AppError('You cannot deactivate your own administrator account.', 400);
  }

  const { name, phone, isActive } = req.body;
  if (name) user.name = name.trim();
  if (phone) user.phone = phone.trim();
  if (isActive !== undefined) user.isActive = Boolean(isActive);
  await user.save();

  res.json({ success: true, message: 'User updated successfully.', user });
});

// SELLER MANAGEMENT
exports.getSellers = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = status ? { verificationStatus: status } : {};
  const sellers = await Seller.find(filter)
    .populate('user', 'name email phone isActive createdAt')
    .sort({ createdAt: -1 });
  res.json({ success: true, sellers });
});

exports.updateSellerStatus = asyncHandler(async (req, res) => {
  const { verificationStatus, rejectionReason = '', commissionRateOverride } = req.body;
  const seller = await Seller.findById(req.params.id);
  if (!seller) throw new AppError('Seller not found.', 404);

  if (verificationStatus) {
    if (!['pending', 'approved', 'rejected', 'suspended'].includes(verificationStatus)) {
      throw new AppError('Invalid verification status.', 400);
    }
    seller.verificationStatus = verificationStatus;
    seller.rejectionReason = rejectionReason;
  }

  if (commissionRateOverride !== undefined) {
    seller.commissionRateOverride =
      commissionRateOverride === '' || commissionRateOverride === null
        ? null
        : Number(commissionRateOverride);
  }

  await seller.save();

  if (verificationStatus) {
    await createNotification({
      userId: seller.user,
      title: `Seller Account ${verificationStatus.toUpperCase()}`,
      message:
        verificationStatus === 'approved'
          ? 'Congratulations! Your seller account is approved. You can now list and sell products.'
          : `Your seller account status is now ${verificationStatus}.${rejectionReason ? ` Reason: ${rejectionReason}` : ''}`,
      type: 'seller',
      link: '/seller/dashboard'
    });
  }

  res.json({ success: true, message: 'Seller updated successfully.', seller });
});

// DELIVERY PARTNER MANAGEMENT
exports.getDeliveryPartners = asyncHandler(async (req, res) => {
  const partners = await DeliveryPartner.find()
    .populate('user', 'name email phone isActive createdAt')
    .sort({ createdAt: -1 });
  res.json({ success: true, deliveryPartners: partners });
});

exports.updateDeliveryPartner = asyncHandler(async (req, res) => {
  const partner = await DeliveryPartner.findById(req.params.id);
  if (!partner) throw new AppError('Delivery partner not found.', 404);

  const { isVerified, isAvailable } = req.body;
  if (isVerified !== undefined) partner.isVerified = Boolean(isVerified);
  if (isAvailable !== undefined) partner.isAvailable = Boolean(isAvailable);
  await partner.save();

  res.json({ success: true, message: 'Delivery partner updated.', deliveryPartner: partner });
});

// PRODUCT, CATEGORY & BRAND MANAGEMENT
exports.getAdminProducts = asyncHandler(async (req, res) => {
  const { approvalStatus, search } = req.query;
  const filter = {};
  if (approvalStatus) filter.approvalStatus = approvalStatus;
  if (search && search.trim()) {
    filter.name = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  const products = await Product.find(filter)
    .populate('category', 'name')
    .populate('brand', 'name')
    .populate('seller', 'businessName verificationStatus')
    .sort({ createdAt: -1 });

  res.json({ success: true, products });
});

exports.updateAdminProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError('Product not found.', 404);

  const fields = [
    'approvalStatus',
    'rejectionReason',
    'isActive',
    'isFeatured',
    'isTrending',
    'name',
    'price',
    'discountPrice',
    'category',
    'brand'
  ];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) product[f] = req.body[f];
  });
  await product.save();

  res.json({ success: true, message: 'Product updated by admin.', product });
});

exports.deleteAdminProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw new AppError('Product not found.', 404);
  res.json({ success: true, message: 'Product removed successfully.' });
});

exports.getCategoriesAdmin = asyncHandler(async (req, res) => {
  const categories = await Category.find().sort({ displayOrder: 1, name: 1 });
  res.json({ success: true, categories });
});

exports.createCategory = asyncHandler(async (req, res) => {
  const { name, description = '', icon = 'bi-tag', image = '', displayOrder = 0 } = req.body;
  const category = await Category.create({
    name: name.trim(),
    slug: slugify(name),
    description,
    icon,
    image,
    displayOrder: Number(displayOrder)
  });
  res.status(201).json({ success: true, message: 'Category created.', category });
});

exports.updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new AppError('Category not found.', 404);
  const { name, description, icon, image, isActive, displayOrder } = req.body;
  if (name) {
    category.name = name.trim();
    category.slug = slugify(name);
  }
  if (description !== undefined) category.description = description;
  if (icon !== undefined) category.icon = icon;
  if (image !== undefined) category.image = image;
  if (isActive !== undefined) category.isActive = Boolean(isActive);
  if (displayOrder !== undefined) category.displayOrder = Number(displayOrder);
  await category.save();
  res.json({ success: true, message: 'Category updated.', category });
});

exports.deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) throw new AppError('Category not found.', 404);
  res.json({ success: true, message: 'Category deleted.' });
});

exports.getBrandsAdmin = asyncHandler(async (req, res) => {
  const brands = await Brand.find().sort({ name: 1 });
  res.json({ success: true, brands });
});

exports.createBrand = asyncHandler(async (req, res) => {
  const { name, description = '', logo = '' } = req.body;
  const brand = await Brand.create({
    name: name.trim(),
    slug: slugify(name),
    description,
    logo
  });
  res.status(201).json({ success: true, message: 'Brand created.', brand });
});

exports.updateBrand = asyncHandler(async (req, res) => {
  const brand = await Brand.findById(req.params.id);
  if (!brand) throw new AppError('Brand not found.', 404);
  if (req.body.name) {
    brand.name = req.body.name.trim();
    brand.slug = slugify(req.body.name);
  }
  if (req.body.description !== undefined) brand.description = req.body.description;
  if (req.body.logo !== undefined) brand.logo = req.body.logo;
  if (req.body.isActive !== undefined) brand.isActive = Boolean(req.body.isActive);
  await brand.save();
  res.json({ success: true, message: 'Brand updated.', brand });
});

exports.deleteBrand = asyncHandler(async (req, res) => {
  const brand = await Brand.findByIdAndDelete(req.params.id);
  if (!brand) throw new AppError('Brand not found.', 404);
  res.json({ success: true, message: 'Brand deleted.' });
});

// ORDER MANAGEMENT & DELIVERY ASSIGNMENT
exports.getOrders = asyncHandler(async (req, res) => {
  const { status, search } = req.query;
  const filter = {};
  if (status) filter.orderStatus = status;
  if (search && search.trim()) {
    filter.orderNumber = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  const orders = await Order.find(filter)
    .populate('customer', 'name email phone')
    .sort({ createdAt: -1 })
    .limit(200);

  const orderIds = orders.map((o) => o._id);
  const [items, assignments] = await Promise.all([
    OrderItem.find({ order: { $in: orderIds } }).populate('seller', 'businessName'),
    DeliveryAssignment.find({ order: { $in: orderIds }, type: 'delivery' }).populate({
      path: 'deliveryPartner',
      populate: { path: 'user', select: 'name phone' }
    })
  ]);

  const itemsMap = {};
  items.forEach((i) => {
    const k = String(i.order);
    itemsMap[k] = itemsMap[k] || [];
    itemsMap[k].push(i);
  });

  const assignMap = {};
  assignments.forEach((a) => {
    assignMap[String(a.order)] = a;
  });

  const enriched = orders.map((o) => ({
    ...o.toObject(),
    items: itemsMap[String(o._id)] || [],
    deliveryAssignment: assignMap[String(o._id)] || null
  }));

  res.json({ success: true, orders: enriched });
});

exports.assignDeliveryPartner = asyncHandler(async (req, res) => {
  const { deliveryPartnerId, notes = '' } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found.', 404);

  if (['cancelled', 'delivered', 'returned'].includes(order.orderStatus)) {
    throw new AppError(`Cannot assign delivery for an order with status '${order.orderStatus}'.`, 400);
  }
  if (order.paymentMethod !== 'COD' && !['DEMO_PAID', 'PAID', 'paid'].includes(order.paymentStatus)) {
    throw new AppError('Cannot dispatch an unpaid online order.', 400);
  }

  const partner = await DeliveryPartner.findById(deliveryPartnerId).populate('user', 'name isActive');
  if (!partner || !partner.user?.isActive) {
    throw new AppError('Delivery partner not found or inactive.', 404);
  }

  const settings = await getSettings();

  let assignment = await DeliveryAssignment.findOne({ order: order._id, type: 'delivery' });
  if (assignment) {
    assignment.deliveryPartner = partner._id;
    assignment.assignedBy = req.user._id;
    assignment.status = 'assigned';
    assignment.notes = notes;
    await assignment.save();
  } else {
    assignment = await DeliveryAssignment.create({
      order: order._id,
      type: 'delivery',
      deliveryPartner: partner._id,
      assignedBy: req.user._id,
      status: 'assigned',
      notes,
      deliveryFee: settings.deliveryPartnerPayoutPerOrder || 40
    });
    await DeliveryPartner.findByIdAndUpdate(partner._id, { $inc: { activeDeliveriesCount: 1 } });
  }

  order.orderStatus = 'assigned';
  order.statusHistory.push({
    status: 'assigned',
    note: `Assigned to delivery partner ${partner.user.name}`,
    updatedBy: req.user._id
  });
  await order.save();

  await Promise.all([
    createNotification({
      userId: partner.user._id,
      title: 'New Delivery Assignment',
      message: `You have been assigned to deliver order ${order.orderNumber}.`,
      type: 'delivery',
      link: '/delivery/assignments'
    }),
    createNotification({
      userId: order.customer,
      title: 'Delivery Partner Assigned',
      message: `Order ${order.orderNumber} has been assigned to ${partner.user.name} for delivery.`,
      type: 'delivery',
      link: `/orders/${order._id}`
    })
  ]);

  res.json({ success: true, message: 'Delivery partner assigned.', assignment, order });
});

exports.updateOrderStatusAdmin = asyncHandler(async (req, res) => {
  const { status, note = '' } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found.', 404);

  if (status === 'cancelled' && order.orderStatus !== 'cancelled') {
    const items = await OrderItem.find({ order: order._id });
    await restoreStockForOrderItems(items, req.user._id, order._id, 'release', note || 'Cancelled by admin');
    await OrderItem.updateMany({ order: order._id }, { sellerStatus: 'cancelled' });
    await reverseOrderCommissions(order._id);
    order.cancelledAt = new Date();
    order.cancellationReason = note || 'Cancelled by administrator';
  }

  order.orderStatus = status;
  order.statusHistory.push({
    status,
    note: note || `Updated to ${status} by administrator`,
    updatedBy: req.user._id
  });
  await order.save();

  res.json({ success: true, message: 'Order status updated.', order });
});

// INVENTORY OVERVIEW
exports.getInventoryAdmin = asyncHandler(async (req, res) => {
  const [products, logs] = await Promise.all([
    Product.find()
      .populate('seller', 'businessName')
      .populate('category', 'name')
      .select('name sku stock minStockLevel reorderPoint price isActive')
      .sort({ stock: 1 }),
    InventoryLog.find()
      .populate('product', 'name sku')
      .populate('seller', 'businessName')
      .populate('performedBy', 'name role')
      .sort({ createdAt: -1 })
      .limit(150)
  ]);

  const lowStock = products.filter((p) => p.stock > 0 && p.stock <= p.minStockLevel);
  const outOfStock = products.filter((p) => p.stock === 0);

  res.json({ success: true, products, lowStock, outOfStock, logs });
});

// RETURNS MANAGEMENT
exports.getReturnsAdmin = asyncHandler(async (req, res) => {
  const returns = await ReturnRequest.find()
    .populate('order', 'orderNumber totalAmount paymentStatus orderStatus')
    .populate('customer', 'name email phone')
    .populate('seller', 'businessName')
    .populate({ path: 'pickupPartner', populate: { path: 'user', select: 'name phone' } })
    .sort({ createdAt: -1 });
  res.json({ success: true, returns });
});

exports.updateReturnAdmin = asyncHandler(async (req, res) => {
  const { status, pickupPartnerId, adminNote = '' } = req.body;
  const ret = await ReturnRequest.findById(req.params.id);
  if (!ret) throw new AppError('Return request not found.', 404);

  if (pickupPartnerId) {
    const partner = await DeliveryPartner.findById(pickupPartnerId);
    if (!partner) throw new AppError('Delivery partner not found.', 404);
    ret.pickupPartner = partner._id;

    await DeliveryAssignment.create({
      order: ret.order,
      returnRequest: ret._id,
      type: 'return_pickup',
      deliveryPartner: partner._id,
      assignedBy: req.user._id,
      status: 'assigned',
      notes: 'Return pickup assignment'
    });

    await createNotification({
      userId: partner.user,
      title: 'New Return Pickup Assignment',
      message: 'You have a new return pickup assignment.',
      type: 'return',
      link: '/delivery/assignments'
    });
  }

  if (status) {
    ret.status = status;
    if (status === 'refunded') {
      const order = await Order.findById(ret.order);
      if (order) {
        const items = await OrderItem.find({ order: order._id });
        await restoreStockForOrderItems(items, req.user._id, order._id, 'return', 'Order returned & refunded');
        await OrderItem.updateMany({ order: order._id }, { sellerStatus: 'returned' });
        await reverseOrderCommissions(order._id);

        order.orderStatus = 'returned';
        order.paymentStatus = 'refunded';
        order.statusHistory.push({
          status: 'returned',
          note: 'Return completed and refunded by administrator',
          updatedBy: req.user._id
        });
        await order.save();

        await Payment.findOneAndUpdate(
          { order: order._id },
          { status: 'refunded', refundAmount: ret.refundAmount }
        );
      }
    }
  }

  if (adminNote) ret.adminNote = adminNote;
  await ret.save();

  await createNotification({
    userId: ret.customer,
    title: 'Return Status Updated',
    message: `Your return request status is now '${ret.status.replace(/_/g, ' ')}'.`,
    type: 'return',
    link: `/orders/${ret.order}`
  });

  res.json({ success: true, message: 'Return request updated.', returnRequest: ret });
});

// FINANCIAL MANAGEMENT
exports.getCommissions = asyncHandler(async (req, res) => {
  const commissions = await Commission.find()
    .populate('seller', 'businessName')
    .populate('order', 'orderNumber orderStatus')
    .sort({ createdAt: -1 })
    .limit(200);
  res.json({ success: true, commissions });
});

exports.getPayouts = asyncHandler(async (req, res) => {
  const payouts = await Payout.find()
    .populate('seller', 'businessName bankDetails')
    .sort({ createdAt: -1 });
  res.json({ success: true, payouts });
});

exports.processPayout = asyncHandler(async (req, res) => {
  const { status, transactionReference = '', notes = '' } = req.body;
  if (!['processing', 'paid', 'rejected'].includes(status)) {
    throw new AppError('Invalid payout status.', 400);
  }

  const payout = await Payout.findById(req.params.id);
  if (!payout) throw new AppError('Payout record not found.', 404);
  if (payout.status === 'paid' || payout.status === 'rejected') {
    throw new AppError(`Payout has already been ${payout.status}.`, 400);
  }

  payout.status = status;
  if (transactionReference) payout.transactionReference = transactionReference;
  if (notes) payout.notes = notes;
  payout.processedBy = req.user._id;
  if (status === 'paid' || status === 'rejected') {
    payout.processedAt = new Date();
  }
  await payout.save();

  const seller = await Seller.findById(payout.seller);
  if (seller) {
    if (status === 'paid') {
      seller.paidOut = Number((seller.paidOut + payout.amount).toFixed(2));
      await seller.save();
    } else if (status === 'rejected') {
      seller.pendingPayout = Number((seller.pendingPayout + payout.amount).toFixed(2));
      await seller.save();
    }

    await createNotification({
      userId: seller.user,
      title: `Payout ${status.toUpperCase()}`,
      message: `Your payout request of ₹${payout.amount} is now ${status}.`,
      type: 'payout',
      link: '/seller/earnings'
    });
  }

  res.json({ success: true, message: `Payout updated to ${status}.`, payout });
});

exports.getPaymentsAdmin = asyncHandler(async (req, res) => {
  const payments = await Payment.find()
    .populate('order', 'orderNumber orderStatus totalAmount')
    .populate('user', 'name email')
    .sort({ createdAt: -1 })
    .limit(200);
  res.json({ success: true, payments });
});

// BANNERS, COUPONS, SETTINGS & NOTIFICATIONS
exports.getBannersAdmin = asyncHandler(async (req, res) => {
  const banners = await Banner.find().sort({ displayOrder: 1, createdAt: -1 });
  res.json({ success: true, banners });
});

exports.createBanner = asyncHandler(async (req, res) => {
  const banner = await Banner.create(req.body);
  res.status(201).json({ success: true, message: 'Banner created.', banner });
});

exports.updateBanner = asyncHandler(async (req, res) => {
  const banner = await Banner.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!banner) throw new AppError('Banner not found.', 404);
  res.json({ success: true, message: 'Banner updated.', banner });
});

exports.deleteBanner = asyncHandler(async (req, res) => {
  const banner = await Banner.findByIdAndDelete(req.params.id);
  if (!banner) throw new AppError('Banner not found.', 404);
  res.json({ success: true, message: 'Banner deleted.' });
});

exports.getCouponsAdmin = asyncHandler(async (req, res) => {
  const coupons = await Coupon.find().sort({ createdAt: -1 });
  res.json({ success: true, coupons });
});

exports.createCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.create({
    ...req.body,
    code: String(req.body.code).trim().toUpperCase()
  });
  res.status(201).json({ success: true, message: 'Coupon created.', coupon });
});

exports.updateCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!coupon) throw new AppError('Coupon not found.', 404);
  res.json({ success: true, message: 'Coupon updated.', coupon });
});

exports.deleteCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id);
  if (!coupon) throw new AppError('Coupon not found.', 404);
  res.json({ success: true, message: 'Coupon deleted.' });
});

exports.getSettingsAdmin = asyncHandler(async (req, res) => {
  const settings = await getSettings();
  res.json({ success: true, settings });
});

exports.updateSettingsAdmin = asyncHandler(async (req, res) => {
  const settings = await getSettings();
  const fields = [
    'platformName',
    'supportEmail',
    'defaultCommissionRate',
    'deliveryCharge',
    'freeDeliveryThreshold',
    'deliveryPartnerPayoutPerOrder',
    'promotionalBannerText'
  ];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) settings[f] = req.body[f];
  });
  await settings.save();
  res.json({ success: true, message: 'Platform settings updated.', settings });
});

exports.broadcastNotification = asyncHandler(async (req, res) => {
  const { role = 'all', title, message, type = 'system' } = req.body;
  const userFilter = role === 'all' ? { isActive: true } : { role, isActive: true };
  const users = await User.find(userFilter).select('_id');
  if (users.length) {
    await Notification.insertMany(
      users.map((u) => ({
        user: u._id,
        title,
        message,
        type
      }))
    );
  }
  res.json({ success: true, message: `Notification sent to ${users.length} user(s).` });
});

// REPORTS & ANALYTICS
exports.getReports = asyncHandler(async (req, res) => {
  const { period = 'monthly' } = req.query;

  let groupId;
  if (period === 'daily') {
    groupId = { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } };
  } else if (period === 'weekly') {
    groupId = {
      $concat: [
        { $toString: { $isoWeekYear: '$createdAt' } },
        '-W',
        { $toString: { $isoWeek: '$createdAt' } }
      ]
    };
  } else if (period === 'annual') {
    groupId = { $toString: { $year: '$createdAt' } };
  } else {
    groupId = { $dateToString: { format: '%Y-%m', date: '$createdAt' } };
  }

  const [salesSeries, productPerformance, sellerPerformance, orderStatusBreakdown, inventorySummary] =
    await Promise.all([
      Order.aggregate([
        { $match: { orderStatus: { $ne: 'cancelled' } } },
        {
          $group: {
            _id: groupId,
            revenue: { $sum: '$totalAmount' },
            orders: { $sum: 1 },
            discountGiven: { $sum: '$discountAmount' }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      OrderItem.aggregate([
        { $match: { sellerStatus: { $ne: 'cancelled' } } },
        {
          $group: {
            _id: '$product',
            name: { $first: '$name' },
            unitsSold: { $sum: '$quantity' },
            revenue: { $sum: '$subtotal' }
          }
        },
        { $sort: { revenue: -1 } },
        { $limit: 10 }
      ]),
      Seller.find()
        .select('businessName verificationStatus totalSales totalEarnings pendingPayout paidOut')
        .sort({ totalSales: -1 })
        .limit(10),
      Order.aggregate([
        {
          $group: {
            _id: '$orderStatus',
            count: { $sum: 1 },
            value: { $sum: '$totalAmount' }
          }
        }
      ]),
      Product.aggregate([
        {
          $group: {
            _id: null,
            totalSkus: { $sum: 1 },
            totalUnits: { $sum: '$stock' },
            inventoryValue: { $sum: { $multiply: ['$stock', '$price'] } },
            lowStockCount: {
              $sum: {
                $cond: [{ $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', '$minStockLevel'] }] }, 1, 0]
              }
            },
            outOfStockCount: {
              $sum: { $cond: [{ $eq: ['$stock', 0] }, 1, 0] }
            }
          }
        }
      ])
    ]);

  res.json({
    success: true,
    period,
    salesSeries: salesSeries.map((s) => ({
      period: s._id,
      revenue: Number(s.revenue.toFixed(2)),
      orders: s.orders,
      discountGiven: Number(s.discountGiven.toFixed(2))
    })),
    productPerformance,
    sellerPerformance,
    orderStatusBreakdown,
    inventorySummary: inventorySummary[0] || {
      totalSkus: 0,
      totalUnits: 0,
      inventoryValue: 0,
      lowStockCount: 0,
      outOfStockCount: 0
    }
  });
});
