const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { sanitizeFilename, generateId } = require('../utils/normalize');

const PDF_DIR = path.join(__dirname, '..', 'uploads', 'pdfs');
const IMPORT_DIR = path.join(__dirname, '..', 'uploads', 'imports');

for (const dir of [PDF_DIR, IMPORT_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const pdfStorage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, PDF_DIR),
  filename: (_, file, cb) => {
    const safe = sanitizeFilename(path.basename(file.originalname, path.extname(file.originalname)));
    cb(null, `${Date.now()}-${generateId().slice(0, 8)}-${safe}.pdf`);
  },
});

const uploadPdf = multer({
  storage: pdfStorage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
  fileFilter: (_, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ext !== '.pdf' || (file.mimetype && file.mimetype !== 'application/pdf')) {
      return cb(new Error('Only PDF files (.pdf) are allowed.'));
    }
    return cb(null, true);
  },
});

const importStorage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, IMPORT_DIR),
  filename: (_, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safe = sanitizeFilename(path.basename(file.originalname, ext));
    cb(null, `${Date.now()}-${generateId().slice(0, 8)}-${safe}${ext}`);
  },
});

const ALLOWED_IMPORT_EXT = new Set(['.csv', '.xlsx', '.xls']);

const uploadImportFile = multer({
  storage: importStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_IMPORT_EXT.has(ext)) {
      return cb(new Error('Only CSV, XLSX, or XLS files are allowed.'));
    }
    return cb(null, true);
  },
});

module.exports = { uploadPdf, uploadImportFile, PDF_DIR, IMPORT_DIR };
