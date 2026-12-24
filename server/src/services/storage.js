const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UPLOAD_DIR = path.join(__dirname, '../../uploads');
exports.UPLOAD_DIR = UPLOAD_DIR;

// Uses Cloudinary when CLOUDINARY_URL is set (images as images, other files as raw), otherwise saves to server/uploads.
exports.saveFile = async (file, folder = 'studybuddy') => {
  if (process.env.CLOUDINARY_URL) {
    const { v2: cloudinary } = require('cloudinary');
    cloudinary.config({ secure: true });
    const resource_type = (file.mimetype || '').startsWith('image/') ? 'image' : 'raw';
    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ resource_type, folder }, (err, r) => (err ? reject(err) : resolve(r.secure_url)))
        .end(file.buffer);
    });
  }
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^.a-z0-9]/g, '');
  const name = crypto.randomBytes(8).toString('hex') + ext;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), file.buffer);
  return '/uploads/' + name;
};
