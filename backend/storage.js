// storage.js - image storage: Cloudinary (free tier) when configured, local disk otherwise.
//
// Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in backend/.env
// to store images in the cloud. Without them the app still works using ./uploads
// (fine for local dev, but Render/Heroku-style hosts wipe that disk on every deploy).

const multer = require('multer');
const path = require('path');
const fs = require('fs');

const useCloud = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET
);

let cloudinary = null;
if (useCloud) {
  cloudinary = require('cloudinary').v2;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

const uploadsDir = path.join(__dirname, 'uploads');
if (!useCloud && !fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);

// Cloud: keep the file in memory just long enough to stream it to Cloudinary.
const multerStorage = useCloud
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: (req, file, cb) => cb(null, 'uploads/'),
      filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, unique + path.extname(file.originalname));
      },
    });

// Returns { imageUrl, imagePublicId } for an uploaded multer file.
async function saveImage(file) {
  if (!useCloud) return { imageUrl: `/uploads/${file.filename}`, imagePublicId: null };

  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      // Plain upload (fast). Resizing/compression happens at delivery time via the URL below -
      // an upload-time transformation would make every submit ~3x slower.
      { folder: 'civicsync', resource_type: 'image' },
      (err, res) => (err ? reject(err) : resolve(res))
    );
    stream.end(file.buffer);
  });
  // f_auto = best format for the browser, q_auto = smart compression, w_1280 = max width
  const optimized = result.secure_url.replace('/upload/', '/upload/f_auto,q_auto,w_1280,c_limit/');
  return { imageUrl: optimized, imagePublicId: result.public_id };
}

// Best-effort removal of an issue's image (never throws).
async function deleteImage(issue) {
  try {
    if (issue.imagePublicId && cloudinary) {
      const r = await cloudinary.uploader.destroy(issue.imagePublicId, { invalidate: true });
      if (r.result !== 'ok') console.warn('Cloudinary delete result:', r.result);
    } else if (issue.imageUrl && issue.imageUrl.startsWith('/uploads/')) {
      const file = path.join(__dirname, issue.imageUrl);
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
  } catch (err) {
    console.warn('Image delete failed:', err.message);
  }
}

module.exports = { useCloud, multerStorage, saveImage, deleteImage };
