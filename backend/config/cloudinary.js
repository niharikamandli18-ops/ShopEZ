const cloudinary = require('cloudinary').v2;
const fs = require('fs');
const path = require('path');

const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
}

const uploadImage = async (file, folder = 'shopez/products') => {
  if (!file) return null;

  if (isCloudinaryConfigured()) {
    const result = await cloudinary.uploader.upload(file.path, {
      folder,
      resource_type: 'image',
      transformation: [{ width: 1200, height: 1200, crop: 'limit', quality: 'auto' }]
    });
    if (fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
    return {
      url: result.secure_url,
      publicId: result.public_id
    };
  }

  // Local fallback stored in /uploads
  const filename = path.basename(file.path);
  return {
    url: `/uploads/${filename}`,
    publicId: `local:${filename}`
  };
};

const deleteImage = async (publicId) => {
  if (!publicId) return;
  if (publicId.startsWith('local:')) {
    const filename = publicId.replace('local:', '');
    const filePath = path.join(__dirname, '..', 'uploads', filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    return;
  }
  if (isCloudinaryConfigured()) {
    await cloudinary.uploader.destroy(publicId);
  }
};

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  uploadImage,
  deleteImage
};
