require('dotenv').config();
const User = require('../models/User');
const { connectDB, disconnectDB } = require('../config/db');

const ensureAdminExists = async () => {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'ShopEZ Admin').trim();
  const phone = (process.env.ADMIN_PHONE || '9999999999').trim();

  if (!email || !password) {
    return null;
  }

  let admin = await User.findOne({ email });
  if (!admin) {
    admin = await User.create({
      name,
      email,
      phone,
      password,
      role: 'admin',
      isActive: true
    });
    if (process.env.NODE_ENV !== 'test') {
      console.log(`Initial administrator created: ${email}`);
    }
  }
  return admin;
};

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      const admin = await ensureAdminExists();
      if (!admin) {
        console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env before running seed:admin');
        process.exit(1);
      }
      console.log(`Admin verified: ${admin.email}`);
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('Failed to seed admin:', err.message);
      process.exit(1);
    }
  })();
}

module.exports = { ensureAdminExists };
