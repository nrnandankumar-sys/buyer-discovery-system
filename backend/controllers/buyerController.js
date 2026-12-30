const { repos } = require('../services/dataService');
const { normalizeEmail, toCsv } = require('../utils/normalize');
const { buildExcelBuffer } = require('../services/extractionService');
const { validateRequiredFields } = require('../utils/validators');

const EXPORT_COLUMNS = [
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
  { key: 'validationStatus', label: 'Validation Status' },
  { key: 'aiCategory', label: 'AI Category' },
  { key: 'aiConfidence', label: 'AI Confidence' },
  { key: 'responseStatus', label: 'Response Status' },
];

async function listBuyers(req, res, next) {
  try {
    const {
      search = '',
      country = '',
      category = '',
      validationStatus = '',
      aiCategory = '',
      source = '',
      sortBy = 'createdAt',
      sortDir = 'desc',
      page = 1,
      limit = 50,
    } = req.query;

    let buyers = await repos.buyers.find({});

    const q = String(search).trim().toLowerCase();
    if (q) {
      buyers = buyers.filter((b) =>
        [b.buyerName, b.companyName, b.email, b.country, b.city, b.productInterest, b.businessCategory]
          .filter(Boolean)
          .some((f) => String(f).toLowerCase().includes(q))
      );
    }
    if (country && country !== 'All') {
      buyers = buyers.filter((b) => String(b.country).toLowerCase() === String(country).toLowerCase());
    }
    if (category && category !== 'All') {
      buyers = buyers.filter(
        (b) => String(b.businessCategory).toLowerCase() === String(category).toLowerCase()
      );
    }
    if (validationStatus && validationStatus !== 'All') {
      buyers = buyers.filter((b) => b.validationStatus === validationStatus);
    }
    if (aiCategory && aiCategory !== 'All') {
      buyers = buyers.filter((b) => b.aiCategory === aiCategory);
    }
    if (source && source !== 'All') {
      buyers = buyers.filter((b) => String(b.dataSource).toLowerCase() === String(source).toLowerCase());
    }

    const dir = sortDir === 'asc' ? 1 : -1;
    buyers.sort((a, b) => {
      const av = a[sortBy] ?? '';
      const bv = b[sortBy] ?? '';
      if (av === bv) return 0;
      return av > bv ? dir : -dir;
    });

    const total = buyers.length;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(500, parseInt(limit, 10) || 50));
    const start = (pageNum - 1) * limitNum;
    const items = buyers.slice(start, start + limitNum);

    return res.json({
      success: true,
      data: {
        items,
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getBuyer(req, res, next) {
  try {
    const buyer = await repos.buyers.findById(req.params.id);
    if (!buyer) {
      return res.status(404).json({ success: false, message: 'Buyer not found.' });
    }
    const validation = await repos.validations.findOne({ normalizedEmail: buyer.normalizedEmail });
    const classification = await repos.classifications.findOne({ buyerId: String(buyer._id) });
    const history = await repos.history.find(
      { normalizedEmail: buyer.normalizedEmail },
      { sort: { sentAt: -1 } }
    );
    const suppression = await repos.suppressions.findOne({ normalizedEmail: buyer.normalizedEmail });

    return res.json({
      success: true,
      data: {
        buyer,
        validation,
        classification,
        history,
        suppressed: Boolean(suppression),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function createBuyer(req, res, next) {
  try {
    const body = req.body || {};
    const missing = validateRequiredFields(body, ['buyerName', 'companyName', 'email']);
    if (missing.length) {
      return res.status(400).json({ success: false, message: `Missing required fields: ${missing.join(', ')}` });
    }

    const normalizedEmail = normalizeEmail(body.email);
    const existing = await repos.buyers.findOne({ normalizedEmail });
    if (existing) {
      await repos.duplicates.create({
        normalizedEmail,
        email: body.email,
        buyerName: body.buyerName,
        companyName: body.companyName,
        source: body.dataSource || 'Manual Entry',
        reason: 'Attempted to add duplicate buyer email',
        status: 'pending_review',
      });
      return res.status(409).json({
        success: false,
        message: 'A buyer with this normalized email already exists in the database.',
        duplicate: true,
        existingId: existing._id,
      });
    }

    const suppressed = await repos.suppressions.findOne({ normalizedEmail });
    const company = await repos.companies.create({
      name: String(body.companyName).trim(),
      normalizedName: String(body.companyName).trim().toLowerCase(),
      website: body.website || '',
      country: body.country || '',
      city: body.city || '',
      businessCategory: body.businessCategory || 'Importers',
      description: body.companyDescription || '',
      source: body.dataSource || 'Manual Entry',
    });

    const buyer = await repos.buyers.create({
      buyerName: String(body.buyerName).trim(),
      companyName: String(body.companyName).trim(),
      companyId: company._id,
      email: String(body.email).trim(),
      normalizedEmail,
      phone: body.phone || '',
      website: body.website || '',
      country: body.country || '',
      city: body.city || '',
      businessCategory: body.businessCategory || 'Importers',
      productInterest: body.productInterest || '',
      companyDescription: body.companyDescription || '',
      dataSource: body.dataSource || 'Manual Entry',
      validationStatus: 'pending',
      aiCategory: 'Unclassified',
      aiConfidence: 0,
      isDuplicate: false,
      optedOut: Boolean(suppressed),
      responseStatus: 'none',
      notes: body.notes || '',
    });

    return res.status(201).json({ success: true, data: buyer });
  } catch (err) {
    return next(err);
  }
}

async function updateBuyer(req, res, next) {
  try {
    const existing = await repos.buyers.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Buyer not found.' });
    }
    const patch = { ...req.body };
    delete patch._id;
    delete patch.createdAt;
    if (patch.email) {
      const normalized = normalizeEmail(patch.email);
      if (normalized !== existing.normalizedEmail) {
        const conflict = await repos.buyers.findOne({ normalizedEmail: normalized });
        if (conflict && String(conflict._id) !== String(existing._id)) {
          return res.status(409).json({
            success: false,
            message: 'Another buyer already uses this email address.',
          });
        }
        patch.normalizedEmail = normalized;
        patch.validationStatus = 'pending';
      }
    }
    const updated = await repos.buyers.updateById(existing._id, patch);
    return res.json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
}

async function deleteBuyer(req, res, next) {
  try {
    const removed = await repos.buyers.deleteById(req.params.id);
    if (!removed) {
      return res.status(404).json({ success: false, message: 'Buyer not found.' });
    }
    await repos.classifications.deleteMany({ buyerId: String(removed._id) });
    return res.json({ success: true, message: 'Buyer deleted.', data: { id: removed._id } });
  } catch (err) {
    return next(err);
  }
}

async function exportBuyers(req, res, next) {
  try {
    const format = String(req.query.format || 'csv').toLowerCase();
    const buyers = await repos.buyers.find({}, { sort: { createdAt: -1 } });

    if (format === 'xlsx' || format === 'excel') {
      const rows = buyers.map((b) => ({
        'Buyer Name': b.buyerName,
        'Company Name': b.companyName,
        'Email Address': b.email,
        'Phone Number': b.phone,
        Website: b.website,
        Country: b.country,
        City: b.city,
        'Business Category': b.businessCategory,
        'Product Interest': b.productInterest,
        'Data Source': b.dataSource,
        'Validation Status': b.validationStatus,
        'AI Category': b.aiCategory,
        'AI Confidence': b.aiConfidence,
        'Response Status': b.responseStatus,
      }));
      const buf = buildExcelBuffer(rows, 'Buyers');
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', 'attachment; filename="buyers_export.xlsx"');
      return res.send(buf);
    }

    const csv = toCsv(buyers, EXPORT_COLUMNS);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="buyers_export.csv"');
    return res.send(csv);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listBuyers,
  getBuyer,
  createBuyer,
  updateBuyer,
  deleteBuyer,
  exportBuyers,
};
