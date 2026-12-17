const Notification = require('../models/Notification');
const User = require('../models/User');

const createNotification = async ({ userId, title, message, type = 'system', link = '' }) => {
  if (!userId) return null;
  return Notification.create({
    user: userId,
    title,
    message,
    type,
    link
  });
};

const notifyAdmins = async ({ title, message, type = 'system', link = '' }) => {
  const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
  if (!admins.length) return [];
  const docs = admins.map((a) => ({
    user: a._id,
    title,
    message,
    type,
    link
  }));
  return Notification.insertMany(docs);
};

module.exports = {
  createNotification,
  notifyAdmins
};
