const Product = require('../models/Product');
const Seller = require('../models/Seller');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const InventoryLog = require('../models/InventoryLog');
const Commission = require('../models/Commission');
const Payout = require('../models/Payout');
const ReturnRequest = require('../models/ReturnRequest');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { uniqueSlug } = require('../utils/slugify');
const { uploadImage, deleteImage } = require('../config/cloudinary');
const { adjustProductStock } = require('../services/inventoryService');
const { syncOrderAggregateStatus } = require('../services/orderLifecycleService');
const { createNotification, notifyAdmins } = require('../services/notificationService');

exports.getProfile = asyncHandler(async (req, res) => {
  const seller = await Seller.findOne({ user: req.user._id }).populate('user', 'name email phone');
  if (!seller) throw new AppError('Seller profile not found.', 404);
  res.json({ success: true, seller });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const seller = await Seller.findOne({ user: req.user._id });
  if (!seller) throw new AppError('Seller profile not found.', 404);

  const {
    businessName,
    businessEmail,
    businessPhone,
    gstNumber,
    businessDescription,
    businessAddress,
    bankDetails
  } = req.body;

  if (businessName) seller.businessName = businessName.trim();
  if (businessEmail !== undefined) seller.businessEmail = businessEmail.trim();
  if (businessPhone !== undefined) seller.businessPhone = businessPhone.trim();
  if (gstNumber !== undefined) seller.gstNumber = gstNumber.trim().toUpperCase();
  if (businessDescription !== undefined) seller.businessDescription = businessDescription.trim();
  if (businessAddress) seller.businessAddress = { ...seller.businessAddress.toObject(), ...businessAddress };
  if (bankDetails) seller.bankDetails = { ...seller.bankDetails.toObject(), ...bankDetails };

  await seller.save();
  res.json({ success: true, message: 'Seller profile updated successfully.', seller });
});

exports.getDashboard = asyncHandler(async (req, res) => {
  const seller = req.seller;
  if (!seller) throw new AppError('Seller profile not found.', 404);

  const [
    totalProducts,
    lowStockProducts,
    outOfStockProducts,
    sellerItems,
    commissions,
    monthlySalesAgg,
    topProductsAgg
  ] = await Promise.all([
    Product.countDocuments({ seller: seller._id, isActive: true }),
    Product.find({
      seller: seller._id,
      isActive: true,
      $expr: { $lte: ['$stock', '$minStockLevel'] }
    }).select('name sku stock minStockLevel reorderPoint price images'),
    Product.countDocuments({ seller: seller._id, isActive: true, stock: 0 }),
    OrderItem.find({ seller: seller._id })
      .populate('order', 'orderNumber orderStatus paymentStatus createdAt')
      .sort({ createdAt: -1 })
      .limit(50),
    Commission.find({ seller: seller._id })
      .populate('order', 'orderNumber createdAt')
      .sort({ createdAt: -1 })
      .limit(20),
    OrderItem.aggregate([
      { $match: { seller: seller._id, sellerStatus: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          grossSales: { $sum: '$subtotal' },
          netEarnings: { $sum: '$sellerEarning' },
          ordersCount: { $sum: 1 },
          unitsSold: { $sum: '$quantity' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 12 }
    ]),
    OrderItem.aggregate([
      { $match: { seller: seller._id, sellerStatus: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: '$product',
          name: { $first: '$name' },
          unitsSold: { $sum: '$quantity' },
          revenue: { $sum: '$subtotal' }
        }
      },
      { $sort: { revenue: -1 } },
      { $limit: 5 }
    ])
  ]);

  const distinctOrderIds = new Set(sellerItems.map((i) => String(i.order?._id || i.order)));
  const pendingOrders = sellerItems.filter((i) =>
    ['pending', 'accepted', 'processing', 'packed'].includes(i.sellerStatus)
  ).length;

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const salesChart = monthlySalesAgg.map((m) => ({
    period: `${monthNames[m._id.month - 1]} ${m._id.year}`,
    sales: Number(m.grossSales.toFixed(2)),
    earnings: Number(m.netEarnings.toFixed(2)),
    orders: m.ordersCount
  }));

  res.json({
    success: true,
    stats: {
      verificationStatus: seller.verificationStatus,
      totalProducts,
      totalOrders: distinctOrderIds.size,
      totalSales: seller.totalSales,
      totalRevenue: seller.totalEarnings,
      pendingPayout: seller.pendingPayout,
      pendingOrders,
      lowStockCount: lowStockProducts.length,
      outOfStockCount: outOfStockProducts
    },
    lowStockProducts,
    recentTransactions: commissions.slice(0, 10),
    salesChart,
    topProductsChart: topProductsAgg
  });
});

exports.getSellerProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({ seller: req.seller._id })
    .populate('category', 'name slug')
    .populate('brand', 'name slug')
    .sort({ createdAt: -1 });
  res.json({ success: true, products });
});

exports.createProduct = asyncHandler(async (req, res) => {
  const {
    name,
    shortDescription = '',
    description,
    category,
    brand,
    price,
    discountPrice,
    stock,
    minStockLevel = 5,
    reorderPoint = 10,
    sku,
    variants,
    specifications,
    tags,
    isFeatured = false,
    isTrending = false
  } = req.body;

  const uploadedImages = [];
  if (req.files && req.files.length) {
    for (const file of req.files) {
      const uploaded = await uploadImage(file);
      if (uploaded) uploadedImages.push(uploaded);
    }
  } else if (req.body.imageUrls) {
    const urls = Array.isArray(req.body.imageUrls)
      ? req.body.imageUrls
      : String(req.body.imageUrls)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    urls.forEach((url) => uploadedImages.push({ url, publicId: '' }));
  }

  let parsedVariants = [];
  if (variants) {
    parsedVariants = typeof variants === 'string' ? JSON.parse(variants) : variants;
  }

  let parsedSpecs = [];
  if (specifications) {
    parsedSpecs = typeof specifications === 'string' ? JSON.parse(specifications) : specifications;
  }

  let parsedTags = [];
  if (tags) {
    parsedTags = Array.isArray(tags)
      ? tags
      : String(tags)
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);
  }

  const normalizedSku =
    (sku && sku.trim().toUpperCase()) ||
    `SKU-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const product = await Product.create({
    seller: req.seller._id,
    name: name.trim(),
    slug: uniqueSlug(name),
    sku: normalizedSku,
    shortDescription,
    description,
    category,
    brand: brand || null,
    price: Number(price),
    discountPrice: discountPrice !== undefined && discountPrice !== '' && discountPrice !== null ? Number(discountPrice) : null,
    stock: Number(stock),
    minStockLevel: Number(minStockLevel),
    reorderPoint: Number(reorderPoint),
    images: uploadedImages,
    variants: parsedVariants,
    specifications: parsedSpecs,
    tags: parsedTags,
    isFeatured: isFeatured === true || isFeatured === 'true',
    isTrending: isTrending === true || isTrending === 'true',
    approvalStatus: 'approved'
  });

  await InventoryLog.create({
    product: product._id,
    seller: req.seller._id,
    changeType: 'initial',
    quantityChange: product.stock,
    previousStock: 0,
    newStock: product.stock,
    reason: 'Initial product creation',
    performedBy: req.user._id
  });

  res.status(201).json({ success: true, message: 'Product created successfully.', product });
});

exports.updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, seller: req.seller._id });
  if (!product) throw new AppError('Product not found.', 404);

  const previousStock = product.stock;
  const updatable = [
    'name',
    'shortDescription',
    'description',
    'category',
    'brand',
    'price',
    'discountPrice',
    'minStockLevel',
    'reorderPoint',
    'isActive',
    'isFeatured',
    'isTrending'
  ];

  updatable.forEach((field) => {
    if (req.body[field] !== undefined) {
      if (field === 'brand' && !req.body[field]) {
        product.brand = null;
      } else if (field === 'discountPrice') {
        product.discountPrice =
          req.body[field] === '' || req.body[field] === null ? null : Number(req.body[field]);
      } else if (['price', 'minStockLevel', 'reorderPoint'].includes(field)) {
        product[field] = Number(req.body[field]);
      } else if (['isActive', 'isFeatured', 'isTrending'].includes(field)) {
        product[field] = req.body[field] === true || req.body[field] === 'true';
      } else {
        product[field] = req.body[field];
      }
    }
  });

  if (req.body.variants !== undefined) {
    product.variants =
      typeof req.body.variants === 'string' ? JSON.parse(req.body.variants) : req.body.variants;
  }
  if (req.body.specifications !== undefined) {
    product.specifications =
      typeof req.body.specifications === 'string'
        ? JSON.parse(req.body.specifications)
        : req.body.specifications;
  }
  if (req.body.tags !== undefined) {
    product.tags = Array.isArray(req.body.tags)
      ? req.body.tags
      : String(req.body.tags)
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);
  }

  if (req.files && req.files.length) {
    for (const file of req.files) {
      const uploaded = await uploadImage(file);
      if (uploaded) product.images.push(uploaded);
    }
  } else if (req.body.imageUrls) {
    const urls = Array.isArray(req.body.imageUrls)
      ? req.body.imageUrls
      : String(req.body.imageUrls)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    if (urls.length) {
      product.images = urls.map((url) => ({ url, publicId: '' }));
    }
  }

  if (req.body.stock !== undefined && Number(req.body.stock) !== previousStock) {
    const newStock = Number(req.body.stock);
    if (newStock < 0) throw new AppError('Stock cannot be negative.', 400);
    product.stock = newStock;
    await InventoryLog.create({
      product: product._id,
      seller: req.seller._id,
      changeType: newStock > previousStock ? 'restock' : 'adjustment',
      quantityChange: newStock - previousStock,
      previousStock,
      newStock,
      reason: req.body.stockReason || 'Product update stock adjustment',
      performedBy: req.user._id
    });
  }

  await product.save();
  res.json({ success: true, message: 'Product updated successfully.', product });
});

exports.deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, seller: req.seller._id });
  if (!product) throw new AppError('Product not found.', 404);

  if (req.query.hard === 'true') {
    for (const img of product.images || []) {
      await deleteImage(img.publicId);
    }
    await product.deleteOne();
    return res.json({ success: true, message: 'Product permanently deleted.' });
  }

  product.isActive = false;
  await product.save();
  res.json({ success: true, message: 'Product deactivated.', product });
});

exports.getInventory = asyncHandler(async (req, res) => {
  const [products, logs] = await Promise.all([
    Product.find({ seller: req.seller._id })
      .populate('category', 'name')
      .select('name sku stock minStockLevel reorderPoint price discountPrice isActive images updatedAt')
      .sort({ stock: 1 }),
    InventoryLog.find({ seller: req.seller._id })
      .populate('product', 'name sku')
      .populate('performedBy', 'name role')
      .sort({ createdAt: -1 })
      .limit(100)
  ]);

  const lowStock = products.filter((p) => p.stock > 0 && p.stock <= p.minStockLevel);
  const outOfStock = products.filter((p) => p.stock === 0);

  res.json({
    success: true,
    products,
    logs,
    alerts: {
      lowStock,
      outOfStock
    }
  });
});

exports.adjustInventory = asyncHandler(async (req, res) => {
  const { quantityChange, changeType = 'restock', reason = '' } = req.body;
  const product = await Product.findOne({ _id: req.params.productId, seller: req.seller._id });
  if (!product) throw new AppError('Product not found.', 404);

  const updated = await adjustProductStock({
    product,
    quantityChange: Number(quantityChange),
    changeType,
    reason,
    userId: req.user._id
  });

  res.json({ success: true, message: 'Inventory adjusted successfully.', product: updated });
});

exports.getSellerOrders = asyncHandler(async (req, res) => {
  const items = await OrderItem.find({ seller: req.seller._id })
    .populate({
      path: 'order',
      populate: { path: 'customer', select: 'name email phone' }
    })
    .populate('product', 'name sku images')
    .sort({ createdAt: -1 });

  res.json({ success: true, orderItems: items });
});

exports.updateSellerOrderItemStatus = asyncHandler(async (req, res) => {
  const { orderId, itemId } = req.params;
  const { status } = req.body;

  const allowed = ['accepted', 'processing', 'packed', 'ready_for_dispatch'];
  if (!allowed.includes(status)) {
    throw new AppError(`Invalid seller status '${status}'.`, 400);
  }

  const item = await OrderItem.findOne({
    _id: itemId,
    order: orderId,
    seller: req.seller._id
  });
  if (!item) throw new AppError('Order item not found.', 404);

  const order = await Order.findById(orderId);
  if (!order) throw new AppError('Order not found.', 404);
  if (order.orderStatus === 'cancelled') {
    throw new AppError('Cannot update a cancelled order.', 400);
  }
  if (order.paymentMethod !== 'COD' && !['DEMO_PAID', 'PAID', 'paid'].includes(order.paymentStatus)) {
    throw new AppError('Cannot fulfill an unpaid online order.', 400);
  }

  item.sellerStatus = status;
  await item.save();

  await syncOrderAggregateStatus(order._id);
  const refreshedOrder = await Order.findById(order._id);
  refreshedOrder.statusHistory.push({
    status: refreshedOrder.orderStatus,
    note: `Seller updated item "${item.name}" to ${status.replace(/_/g, ' ')}`,
    updatedBy: req.user._id
  });
  await refreshedOrder.save();

  await createNotification({
    userId: order.customer,
    title: 'Order Update',
    message: `Item "${item.name}" in order ${order.orderNumber} is now ${status.replace(/_/g, ' ')}.`,
    type: 'order',
    link: `/orders/${order._id}`
  });

  if (status === 'ready_for_dispatch') {
    await notifyAdmins({
      title: 'Order Ready for Dispatch',
      message: `Order ${order.orderNumber} is ready for delivery partner assignment.`,
      type: 'delivery',
      link: '/admin/orders'
    });
  }

  res.json({ success: true, message: 'Order item status updated.', item, order: refreshedOrder });
});

exports.getSellerReturns = asyncHandler(async (req, res) => {
  const returns = await ReturnRequest.find({ seller: req.seller._id })
    .populate('order', 'orderNumber totalAmount orderStatus')
    .populate('customer', 'name email phone')
    .sort({ createdAt: -1 });
  res.json({ success: true, returns });
});

exports.updateSellerReturn = asyncHandler(async (req, res) => {
  const { status, note = '' } = req.body;
  const ret = await ReturnRequest.findOne({ _id: req.params.id, seller: req.seller._id });
  if (!ret) throw new AppError('Return request not found.', 404);

  if (!['approved', 'rejected'].includes(status)) {
    throw new AppError('Seller can only approve or reject a return request.', 400);
  }

  ret.status = status;
  if (note) ret.adminNote = note;
  await ret.save();

  await createNotification({
    userId: ret.customer,
    title: `Return ${status === 'approved' ? 'Approved' : 'Rejected'}`,
    message: `Your return request has been ${status}.`,
    type: 'return',
    link: `/orders/${ret.order}`
  });

  res.json({ success: true, message: `Return request ${status}.`, returnRequest: ret });
});

exports.getEarnings = asyncHandler(async (req, res) => {
  const seller = await Seller.findById(req.seller._id);
  const [commissions, payouts] = await Promise.all([
    Commission.find({ seller: seller._id })
      .populate('order', 'orderNumber orderStatus createdAt')
      .populate('orderItem', 'name quantity price')
      .sort({ createdAt: -1 }),
    Payout.find({ seller: seller._id }).sort({ createdAt: -1 })
  ]);

  const totalCommissionDeducted = commissions
    .filter((c) => c.status !== 'reversed')
    .reduce((acc, c) => acc + c.commissionAmount, 0);

  res.json({
    success: true,
    summary: {
      totalSales: seller.totalSales,
      totalCommissionDeducted: Number(totalCommissionDeducted.toFixed(2)),
      netEarnings: seller.totalEarnings,
      pendingPayout: seller.pendingPayout,
      paidOut: seller.paidOut
    },
    commissions,
    payouts
  });
});

exports.requestPayout = asyncHandler(async (req, res) => {
  const { amount, payoutMethod = 'bank_transfer', notes = '' } = req.body;
  const seller = await Seller.findById(req.seller._id);
  const requested = Number(amount);

  if (!requested || requested <= 0) {
    throw new AppError('Payout amount must be greater than zero.', 400);
  }
  if (requested > seller.pendingPayout) {
    throw new AppError(`Requested amount exceeds available balance (₹${seller.pendingPayout}).`, 400);
  }

  const payout = await Payout.create({
    seller: seller._id,
    amount: requested,
    payoutMethod,
    notes,
    status: 'pending'
  });

  seller.pendingPayout = Number((seller.pendingPayout - requested).toFixed(2));
  await seller.save();

  await notifyAdmins({
    title: 'New Seller Payout Request',
    message: `${seller.businessName} requested a payout of ₹${requested}.`,
    type: 'payout',
    link: '/admin/finance'
  });

  res.status(201).json({ success: true, message: 'Payout request submitted.', payout });
});
