const multer = require('multer');
const path = require('node:path');
const httpError = require('../../utils/httpError');

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const allowedExtensions = new Set(['.pdf', '.txt', '.md']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
    fields: 2,
    fieldSize: 2000
  },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!allowedExtensions.has(extension)) {
      callback(httpError(
        415,
        'UNSUPPORTED_MATERIAL_TYPE',
        'Upload a PDF, TXT, or Markdown file.'
      ));
      return;
    }
    callback(null, true);
  }
});

function uploadMaterialFile(req, res, next) {
  upload.single('file')(req, res, (error) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE';
      next(httpError(
        tooLarge ? 413 : 400,
        tooLarge ? 'MATERIAL_TOO_LARGE' : 'INVALID_MATERIAL_UPLOAD',
        tooLarge
          ? 'Material files must be 5 MB or smaller.'
          : 'Upload one material file with the file field.'
      ));
      return;
    }

    next(error);
  });
}

module.exports = { MAX_UPLOAD_BYTES, uploadMaterialFile };
