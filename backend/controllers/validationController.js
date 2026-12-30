const { repos } = require('../services/dataService');
const {
  validateSingleEmail,
  validateBuyersBatch,
  MAILBOX_DISCLAIMER,
} = require('../services/validationService');

async function getValidationOverview(req, res, next) {
  try {
    const items = await repos.validations.find({}, { sort: { checkedAt: -1 } });
    const summary = {
      total: items.length,
      validFormatMx: items.filter((i) => i.status === 'valid_format_mx').length,
      invalid: items.filter((i) => i.status === 'invalid').length,
      unknown: items.filter((i) => i.status === 'unknown').length,
      duplicates: items.filter((i) => i.isDuplicate).length,
      suppressed: items.filter((i) => i.isSuppressed).length,
      disclaimer: MAILBOX_DISCLAIMER,
    };
    return res.json({ success: true, data: { summary, items } });
  } catch (err) {
    return next(err);
  }
}

async function runSingleValidation(req, res, next) {
  try {
    const { email, buyerId = null } = req.body || {};
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email address is required.' });
    }
    const result = await validateSingleEmail({ email, buyerId });
    return res.json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

async function runBatchValidation(req, res, next) {
  try {
    const { buyerIds = null } = req.body || {};
    const out = await validateBuyersBatch(buyerIds);
    return res.json({ success: true, data: out });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getValidationOverview, runSingleValidation, runBatchValidation };
