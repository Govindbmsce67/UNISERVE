const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const uploadDirectory = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadDirectory, { recursive: true });

const allowedTypes = {
  'application/pdf': '.pdf',
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': '.png',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDirectory,
    filename: (req, file, callback) => {
      const extensions = allowedTypes[file.mimetype];
      const extension = Array.isArray(extensions) ? extensions[0] : extensions;
      callback(null, `${crypto.randomUUID()}${extension || ''}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    const expectedExtensions = allowedTypes[file.mimetype];
    const validExtensions = Array.isArray(expectedExtensions) ? expectedExtensions : [expectedExtensions];
    const actualExtension = path.extname(file.originalname).toLowerCase();
    if (!expectedExtensions || !validExtensions.includes(actualExtension)) {
      const error = new Error('Upload a PDF, JPG, JPEG, or PNG file.');
      error.code = 'INVALID_FILE_TYPE';
      return callback(error);
    }
    callback(null, true);
  },
});

const verifyRequestUpload = async (req, res, next) => {
  if (!req.file) return next();
  try {
    const data = await fs.promises.readFile(req.file.path);
    const valid = req.file.mimetype === 'application/pdf'
      ? data.subarray(0, 5).toString() === '%PDF-'
      : req.file.mimetype === 'image/jpeg'
        ? data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
        : data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if (!valid) {
      await fs.promises.unlink(req.file.path);
      return res.status(400).json({ message: 'The file contents do not match the selected file type.' });
    }
    return next();
  } catch {
    if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
    return res.status(500).json({ message: 'Unable to verify uploaded file.' });
  }
};
const parseRequestUpload = (req, res, next) => {
  upload.fields([
    { name: 'attachment', maxCount: 1 },
    { name: 'file', maxCount: 1 },
  ])(req, res, (error) => {
    const uploadedFiles = [
      ...(req.files?.attachment || []),
      ...(req.files?.file || []),
    ];

    if (error) {
      uploadedFiles.forEach((f) => {
        if (f?.path) fs.unlink(f.path, () => {});
      });
      if (req.file?.path) fs.unlink(req.file.path, () => {});
      const tooLarge = error.code === 'LIMIT_FILE_SIZE';
      const unexpectedField = error.code === 'LIMIT_UNEXPECTED_FILE';
      return res.status(tooLarge ? 413 : 400).json({
        message: tooLarge
          ? 'Attachment must be 5 MB or smaller.'
          : unexpectedField
            ? 'Unexpected file field. Use "attachment" or "file" for your upload.'
            : error.message || 'Unable to process attachment.',
      });
    }

    if (uploadedFiles.length > 1) {
      uploadedFiles.forEach((f) => {
        if (f?.path) fs.unlink(f.path, () => {});
      });
      return res.status(400).json({ message: 'Upload only one attachment.' });
    }

    req.file = uploadedFiles[0] || undefined;
    return next();
  });
};

module.exports = { parseRequestUpload, verifyRequestUpload, uploadDirectory };