const { repos } = require('../services/dataService');
const {
  ALLOWED_CATEGORIES,
  isGeminiConfigured,
  classifyBuyer,
  classifyBatch,
  overrideClassification,
} = require('../services/geminiService');

async function getClassifications(req, res, next) {
  try {
    const buyers = await repos.buyers.find({}, { sort: { updatedAt: -1 } });
    const records = await repos.classifications.find({}, { sort: { classifiedAt: -1 } });
    const map = new Map(records.map((r) => [String(r.buyerId), r]));

    const items = buyers.map((b) => {
      const c = map.get(String(b._id));
      return {
        buyerId: b._id,
        buyerName: b.buyerName,
        companyName: b.companyName,
        email: b.email,
        country: b.country,
        businessCategory: b.businessCategory,
        productInterest: b.productInterest,
        companyDescription: b.companyDescription,
        category: c?.category || b.aiCategory || 'Unclassified',
        suggestedCategories: c?.suggestedCategories || [],
        productRelevance: c?.productRelevance || b.aiRelevance || 'Unknown',
        relevanceScore: c?.relevanceScore ?? 0,
        confidenceScore: c?.confidenceScore ?? b.aiConfidence ?? 0,
        reasoning: c?.reasoning || 'Not yet classified.',
        modelUsed: c?.modelUsed || b.aiSource || '',
        isManualOverride: Boolean(c?.isManualOverride || b.aiManualOverride),
        classifiedAt: c?.classifiedAt || null,
      };
    });

    const distribution = {};
    for (const item of items) {
      distribution[item.category] = (distribution[item.category] || 0) + 1;
    }

    return res.json({
      success: true,
      data: {
        geminiConfigured: isGeminiConfigured(),
        mode: isGeminiConfigured() ? 'gemini_live' : 'demo',
        allowedCategories: ALLOWED_CATEGORIES,
        totalClassified: items.filter((i) => i.category !== 'Unclassified').length,
        totalBuyers: items.length,
        distribution,
        items,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function runSingleClassification(req, res, next) {
  try {
    const { buyerId } = req.body || {};
    if (!buyerId) {
      return res.status(400).json({ success: false, message: 'buyerId is required.' });
    }
    const result = await classifyBuyer(buyerId);
    return res.json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

async function runBatchClassification(req, res, next) {
  try {
    const { buyerIds = null } = req.body || {};
    const result = await classifyBatch(buyerIds);
    return res.json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

async function manualOverride(req, res, next) {
  try {
    const { buyerId, category, reasoning } = req.body || {};
    if (!buyerId || !category) {
      return res.status(400).json({ success: false, message: 'buyerId and category are required.' });
    }
    const result = await overrideClassification(buyerId, category, reasoning);
    return res.json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getClassifications,
  runSingleClassification,
  runBatchClassification,
  manualOverride,
};
