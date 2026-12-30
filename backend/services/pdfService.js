const fs = require('fs');
const path = require('path');
const { PDF_DIR } = require('../middleware/upload');
const { repos } = require('./dataService');

function resolveSafePdfPath(storedFilename) {
  const base = path.basename(String(storedFilename || ''));
  const resolved = path.join(PDF_DIR, base);
  if (!resolved.startsWith(PDF_DIR)) {
    throw new Error('Invalid PDF path.');
  }
  return resolved;
}

function estimatePdfPages(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'latin1');
    const matches = content.match(/\/Type\s*\/Page\b/g);
    return matches ? Math.max(1, matches.length) : 1;
  } catch {
    return 1;
  }
}

async function listPdfs() {
  return repos.pdfs.find({}, { sort: { isDefault: -1, createdAt: -1 } });
}

async function getPdfWithPath(id) {
  const pdf = await repos.pdfs.findById(id);
  if (!pdf) return null;
  const fullPath = resolveSafePdfPath(pdf.storedFilename);
  return { pdf, fullPath, exists: fs.existsSync(fullPath) };
}

async function setDefaultPdf(id) {
  const all = await repos.pdfs.find({});
  for (const item of all) {
    await repos.pdfs.updateById(item._id, { isDefault: String(item._id) === String(id) });
  }
  return repos.pdfs.findById(id);
}

function deletePhysicalPdf(storedFilename) {
  try {
    const fullPath = resolveSafePdfPath(storedFilename);
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
  } catch {
    // Ignore missing file on cleanup
  }
}

module.exports = {
  resolveSafePdfPath,
  estimatePdfPages,
  listPdfs,
  getPdfWithPath,
  setDefaultPdf,
  deletePhysicalPdf,
};
