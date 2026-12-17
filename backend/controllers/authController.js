const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Seller = require('../models/Seller');
const DeliveryPartner = require('../models/DeliveryPartner');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyAdmins } = require('../services/notificationService');

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });

const buildAuthPayload = async (user) => {
  const safeUser = {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    avatar: user.avatar,
    isActive: user.isActive,
    createdAt: user.createdAt
  };

  let roleProfile = null;
  if (user.role === 'seller') {
    roleProfile = await Seller.findOne({ user: user._id });
  } else if (user.role === 'delivery') {
    roleProfile = await DeliveryPartner.findOne({ user: user._id });
  }

  return { user: safeUser, roleProfile };
};

const sendTokenResponse = async (user, statusCode, res, message = 'Success') => {
  const token = signToken(user);
  const { user: safeUser, roleProfile } = await buildAuthPayload(user);

  const cookieOptions = {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000
  };

  res.cookie('token', token, cookieOptions);
  res.status(statusCode).json({
    success: true,
    message,
    token,
    user: safeUser,
    roleProfile
  });
};

exports.register = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    phone,
    password,
    role = 'customer',
    businessName,
    gstNumber,
    businessAddress,
    vehicleType,
    vehicleNumber,
    licenseNumber
  } = req.body;

  if (role === 'admin') {
    throw new AppError('Administrator registration is prohibited.', 403);
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    phone,
    password,
    role
  });

  if (role === 'seller') {
    await Seller.create({
      user: user._id,
      businessName: businessName || `${name} Store`,
      businessEmail: email.toLowerCase(),
      businessPhone: phone,
      gstNumber: gstNumber || '',
      businessAddress: businessAddress || {},
      verificationStatus: 'pending'
    });

    await notifyAdmins({
      title: 'New Seller Application',
      message: `${businessName || name} applied for a seller account and awaits approval.`,
      type: 'seller',
      link: '/admin/sellers'
    });
  } else if (role === 'delivery') {
    await DeliveryPartner.create({
      user: user._id,
      vehicleType: vehicleType || 'bike',
      vehicleNumber: vehicleNumber || '',
      licenseNumber: licenseNumber || '',
      isAvailable: true,
      isVerified: true
    });
  }

  await sendTokenResponse(user, 201, res, 'Account registered successfully.');
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact support.', 403);
  }

  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  await sendTokenResponse(user, 200, res, 'Logged in successfully.');
});

exports.logout = asyncHandler(async (req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: process.env.NODE_ENV === 'production'
  });
  res.json({ success: true, message: 'Logged out successfully.' });
});

exports.getMe = asyncHandler(async (req, res) => {
  const payload = await buildAuthPayload(req.user);
  res.json({ success: true, ...payload });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, avatar } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError('User not found.', 404);

  if (name) user.name = name.trim();
  if (phone) user.phone = phone.trim();
  if (avatar !== undefined) user.avatar = avatar;
  await user.save();

  const payload = await buildAuthPayload(user);
  res.json({ success: true, message: 'Profile updated successfully.', ...payload });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!user || !(await user.comparePassword(currentPassword))) {
    throw new AppError('Current password is incorrect.', 400);
  }

  user.password = newPassword;
  await user.save();

  await sendTokenResponse(user, 200, res, 'Password updated successfully.');
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  if (!user) {
    return res.json({
      success: true,
      message: 'If an account matches that email, a password reset link has been generated.'
    });
  }

  const rawToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');
  const resetUrl = `${clientUrl}/reset-password/${rawToken}`;

  res.json({
    success: true,
    message: 'Password reset token generated. Check your email or use the reset link.',
    ...(process.env.NODE_ENV !== 'production' ? { resetToken: rawToken, resetUrl } : {})
  });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpire: { $gt: Date.now() }
  }).select('+resetPasswordToken +resetPasswordExpire');

  if (!user) {
    throw new AppError('Password reset token is invalid or has expired.', 400);
  }

  user.password = req.body.password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;
  await user.save();

  await sendTokenResponse(user, 200, res, 'Password has been reset successfully.');
});
