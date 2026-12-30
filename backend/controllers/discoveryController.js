const { searchBuyers } = require('../services/discoveryService');
const { repos } = require('../services/dataService');
const { normalizeEmail } = require('../utils/normalize');

async function discover(req, res, next) {
  try {
    const payload = req.method === 'POST' ? req.body || {} : req.query || {};
    const result = await searchBuyers(payload);
    return res.json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

async function saveDiscoveredBuyers(req, res, next) {
  try {
    const { buyers = [] } = req.body || {};
    if (!Array.isArray(buyers) || buyers.length === 0) {
      return res.status(400).json({ success: false, message: 'No buyers provided to save.' });
    }

    const saved = [];
    const duplicates = [];
    const skipped = [];

    for (const item of buyers) {
      const normalizedEmail = normalizeEmail(item.email);
      if (!normalizedEmail) {
        skipped.push({ companyName: item.companyName, reason: 'No email address provided. Add one manually first.' });
        continue;
      }
      const existing = await repos.buyers.findOne({ normalizedEmail });
      if (existing) {
        duplicates.push({ email: item.email, companyName: item.companyName, reason: 'Already in buyer database' });
        await repos.duplicates.create({
          normalizedEmail,
          email: item.email,
          buyerName: item.buyerName || '',
          companyName: item.companyName || '',
          source: 'Buyer Discovery',
          reason: 'Email already exists in database',
          status: 'pending_review',
        });
        continue;
      }

      const created = await repos.buyers.create({
        buyerName: item.buyerName || 'Procurement Contact',
        companyName: item.companyName || 'Discovered Company',
        email: item.email.trim(),
        normalizedEmail,
        phone: item.phone || '',
        website: item.website || '',
        country: item.country || '',
        city: item.city || '',
        businessCategory: item.businessCategory || 'Importers',
        productInterest: item.productInterest || '',
        companyDescription: item.companyDescription || '',
        dataSource: item.dataSource || 'Buyer Discovery',
        validationStatus: 'pending',
        aiCategory: 'Unclassified',
        aiConfidence: 0,
        isDuplicate: false,
        optedOut: false,
        responseStatus: 'none',
      });
      saved.push(created);
    }

    return res.status(201).json({
      success: true,
      data: {
        savedCount: saved.length,
        duplicateCount: duplicates.length,
        skippedCount: skipped.length,
        saved,
        duplicates,
        skipped,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { discover, saveDiscoveredBuyers };
