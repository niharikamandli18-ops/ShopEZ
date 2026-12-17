const Address = require('../models/Address');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

exports.getAddresses = asyncHandler(async (req, res) => {
  const addresses = await Address.find({ user: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
  res.json({ success: true, addresses });
});

exports.addAddress = asyncHandler(async (req, res) => {
  const { fullName, phone, street, landmark, city, state, postalCode, country, label, isDefault } = req.body;

  if (isDefault) {
    await Address.updateMany({ user: req.user._id }, { isDefault: false });
  }

  const count = await Address.countDocuments({ user: req.user._id });
  const address = await Address.create({
    user: req.user._id,
    fullName,
    phone,
    street,
    landmark,
    city,
    state,
    postalCode,
    country: country || 'India',
    label: label || 'Home',
    isDefault: isDefault || count === 0
  });

  res.status(201).json({ success: true, message: 'Address added successfully.', address });
});

exports.updateAddress = asyncHandler(async (req, res) => {
  const address = await Address.findOne({ _id: req.params.id, user: req.user._id });
  if (!address) throw new AppError('Address not found.', 404);

  if (req.body.isDefault) {
    await Address.updateMany({ user: req.user._id }, { isDefault: false });
  }

  const fields = ['fullName', 'phone', 'street', 'landmark', 'city', 'state', 'postalCode', 'country', 'label', 'isDefault'];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) address[f] = req.body[f];
  });

  await address.save();
  res.json({ success: true, message: 'Address updated successfully.', address });
});

exports.deleteAddress = asyncHandler(async (req, res) => {
  const address = await Address.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!address) throw new AppError('Address not found.', 404);

  if (address.isDefault) {
    const first = await Address.findOne({ user: req.user._id }).sort({ createdAt: -1 });
    if (first) {
      first.isDefault = true;
      await first.save();
    }
  }

  res.json({ success: true, message: 'Address deleted successfully.' });
});
