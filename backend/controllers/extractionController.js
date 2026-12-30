const fs = require('fs');
const {
  parseUploadedFile,
  importStructuredRecords,
  buildExcelBuffer,
} = require('../services/extractionService');
const { toCsv } = require('../utils/normalize');

async function uploadAndExtract(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload a CSV or Excel file.' });
    }
    const records = parseUploadedFile(req.file.path, req.file.originalname);
    // Clean up temporary file after parsing
    try {
      fs.unlinkSync(req.file.path);
    } catch {
      // ignore
    }

    const autoImport = String(req.body?.autoImport || 'false') === 'true';
    if (autoImport) {
      const importSummary = await importStructuredRecords(records, { skipDuplicates: true });
      return res.json({
        success: true,
        data: {
          filename: req.file.originalname,
          parsedCount: records.length,
          autoImported: true,
          importSummary,
          records,
        },
      });
    }

    return res.json({
      success: true,
      data: {
        filename: req.file.originalname,
        parsedCount: records.length,
        autoImported: false,
        records,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function commitExtractedRecords(req, res, next) {
  try {
    const { records = [], skipDuplicates = true } = req.body || {};
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ success: false, message: 'No extracted records provided.' });
    }
    const summary = await importStructuredRecords(records, { skipDuplicates });
    return res.status(201).json({ success: true, data: summary });
  } catch (err) {
    return next(err);
  }
}

async function exportTemplate(req, res) {
  const sample = [
    {
      buyerName: 'Elena Rossi',
      companyName: 'Alpine Botanicals Srl',
      email: 'buyers@alpinebotanicals-demo.it',
      phone: '+39 02 5550191',
      website: 'https://alpinebotanicals-demo.it',
      country: 'Italy',
      city: 'Milan',
      businessCategory: 'Importers',
      productInterest: 'Essential Oils, Organic Spices',
      dataSource: 'Trade Directory',
    },
    {
      buyerName: 'John Carter',
      companyName: 'Pacific Wellness Wholesale',
      email: 'j.carter@pacificwellness-demo.com',
      phone: '+1 415 5550120',
      website: 'https://pacificwellness-demo.com',
      country: 'United States',
      city: 'San Francisco',
      businessCategory: 'Wholesalers',
      productInterest: 'Herbal Teas, Botanical Skincare',
      dataSource: 'LinkedIn',
    },
  ];
  const format = String(req.query.format || 'csv').toLowerCase();
  if (format === 'xlsx') {
    const buf = buildExcelBuffer(sample, 'BuyerTemplate');
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="buyer_import_template.xlsx"');
    return res.send(buf);
  }
  const csv = toCsv(sample, [
    { key: 'buyerName', label: 'Buyer Name' },
    { key: 'companyName', label: 'Company Name' },
    { key: 'email', label: 'Email Address' },
    { key: 'phone', label: 'Phone Number' },
    { key: 'website', label: 'Website' },
    { key: 'country', label: 'Country' },
    { key: 'city', label: 'City' },
    { key: 'businessCategory', label: 'Business Category' },
    { key: 'productInterest', label: 'Product Interest' },
    { key: 'dataSource', label: 'Data Source' },
  ]);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="buyer_import_template.csv"');
  return res.send(csv);
}

module.exports = { uploadAndExtract, commitExtractedRecords, exportTemplate };
