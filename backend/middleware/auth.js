const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Seller = require('../models/Seller');
const DeliveryPartner = require('../models/DeliveryPartner');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const extractToken = (req) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return req.headers.authorization.split(' ')[1];
  }
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }
  return null;
};

const protect = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new AppError('Authentication required. Please log in.', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    throw new AppError('Invalid or expired session token. Please log in again.', 401);
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    throw new AppError('User account no longer exists.', 401);
  }
  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact support.', 403);
  }

  req.user = user;

  if (user.role === 'seller') {
    req.seller = await Seller.findOne({ user: user._id });
  } else if (user.role === 'delivery') {
    req.deliveryPartner = await DeliveryPartner.findOne({ user: user._id });
  }

  next();
});

const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (user && user.isActive) {
      req.user = user;
    }
  } catch (err) {
    // Ignore invalid optional token
  }
  next();
});

const authorize = (...roles) => (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }
  if (!roles.includes(req.user.role)) {
    return next(new AppError(`Access denied for role '${req.user.role}'.`, 403));
  }
  next();
};

const requireApprovedSeller = (req, res, next) => {
  if (!req.seller) {
    return next(new AppError('Seller profile not found.', 404));
  }
  if (req.seller.verificationStatus !== 'approved') {
    return next(
      new AppError(
        `Seller account is currently '${req.seller.verificationStatus}'. Administrator approval is required to manage products or fulfill sales.`,
        403
      )
    );
  }
  next();
};

module.exports = {
  protect,
  optionalAuth,
  authorize,
  requireApprovedSeller
};
