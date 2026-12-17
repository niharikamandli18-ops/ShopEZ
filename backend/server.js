require('dotenv').config();
const app = require('./app');
const { connectDB } = require('./config/db');
const { ensureAdminExists } = require('./utils/seedAdmin');
const { seedDemoDataIfEmpty } = require('./utils/seedDemo');

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    console.error('FATAL: JWT_SECRET environment variable must be set in production.');
    process.exit(1);
  }
  process.env.JWT_SECRET = 'shopez_dev_only_secret_key_change_in_production_2026';
}

const startServer = async () => {
  try {
    await connectDB();
    await ensureAdminExists();

    if (process.env.AUTO_SEED_DEMO === 'true') {
      await seedDemoDataIfEmpty();
    }

    app.listen(PORT, () => {
      console.log(`ShopEZ API running on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
    });
  } catch (err) {
    console.error('Failed to start ShopEZ server:', err);
    process.exit(1);
  }
};

startServer();
