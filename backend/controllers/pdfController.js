const { repos } = require('../services/dataService');
const {
  listPdfs,
  getPdfWithPath,
  estimatePdfPages,
  setDefaultPdf,
  deletePhysicalPdf,
} = require('../services/pdfService');

async function getPdfs(req, res, next) {
  try {
    const items = await listPdfs();
    return res.json({ success: true, data: items });
  } catch (err) {
    return next(err);
  }
}

async function uploadPdf(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please attach a PDF file.' });
    }
    const pageCount = estimatePdfPages(req.file.path);
    const makeDefault = String(req.body?.isDefault || 'false') === 'true';

    const created = await repos.pdfs.create({
      title: String(req.body?.title || req.file.originalname.replace(/\.pdf$/i, '')).trim(),
      description: String(req.body?.description || '').trim(),
      companyInfo: String(req.body?.companyInfo || '').trim(),
      productHighlights: String(req.body?.productHighlights || '').trim(),
      originalFilename: req.file.originalname,
      storedFilename: req.file.filename,
      mimeType: 'application/pdf',
      sizeBytes: req.file.size,
      pageCount,
      isDefault: false,
      uploadedBy: req.user?.email || 'exporter',
    });

    const finalDoc = makeDefault || (await repos.pdfs.count()) === 1
      ? await setDefaultPdf(created._id)
      : created;

    return res.status(201).json({ success: true, data: finalDoc });
  } catch (err) {
    return next(err);
  }
}

async function replacePdf(req, res, next) {
  try {
    const existing = await repos.pdfs.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'PDF record not found.' });
    }
    const patch = {
      title: req.body?.title !== undefined ? String(req.body.title).trim() : existing.title,
      description:
        req.body?.description !== undefined ? String(req.body.description).trim() : existing.description,
      companyInfo:
        req.body?.companyInfo !== undefined ? String(req.body.companyInfo).trim() : existing.companyInfo,
      productHighlights:
        req.body?.productHighlights !== undefined
          ? String(req.body.productHighlights).trim()
          : existing.productHighlights,
    };

    if (req.file) {
      deletePhysicalPdf(existing.storedFilename);
      patch.originalFilename = req.file.originalname;
      patch.storedFilename = req.file.filename;
      patch.sizeBytes = req.file.size;
      patch.pageCount = estimatePdfPages(req.file.path);
    }

    const updated = await repos.pdfs.updateById(existing._id, patch);
    return res.json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
}

async function markDefault(req, res, next) {
  try {
    const existing = await repos.pdfs.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'PDF not found.' });
    const updated = await setDefaultPdf(existing._id);
    return res.json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
}

async function deletePdf(req, res, next) {
  try {
    const removed = await repos.pdfs.deleteById(req.params.id);
    if (!removed) return res.status(404).json({ success: false, message: 'PDF not found.' });
    deletePhysicalPdf(removed.storedFilename);
    return res.json({ success: true, message: 'PDF deleted.' });
  } catch (err) {
    return next(err);
  }
}

async function streamPdf(req, res, next) {
  try {
    const info = await getPdfWithPath(req.params.id);
    if (!info || !info.exists) {
      return res.status(404).json({ success: false, message: 'PDF file not found on disk.' });
    }
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${info.pdf.originalFilename.replace(/"/g, '')}"`
    );
    return res.sendFile(info.fullPath);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getPdfs,
  uploadPdf,
  replacePdf,
  markDefault,
  deletePdf,
  streamPdf,
};
