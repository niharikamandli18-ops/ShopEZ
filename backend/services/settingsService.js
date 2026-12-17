const PlatformSettings = require('../models/PlatformSettings');

const getSettings = async () => {
  let settings = await PlatformSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await PlatformSettings.create({ key: 'default' });
  }
  return settings;
};

module.exports = { getSettings };
