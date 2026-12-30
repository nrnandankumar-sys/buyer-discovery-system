const { repos } = require('../services/dataService');
const { toCsv } = require('../utils/normalize');
const { checkEmailStatus, getDuplicateOverview } = require('../services/duplicateService');
const { normalizeEmail } = require('../utils/normalize');

async function getHistory(req, res, next) {
  try {
    const { search = '', status = '', campaignId = '' } = req.query;
    let items = await repos.history.find({}, { sort: { sentAt: -1 } });

    const q = String(search).trim().toLowerCase();
    if (q) {
      items = items.filter((h) =>
        [h.buyerName, h.companyName, h.email, h.campaignName, h.subject, h.attachmentName]
          .filter(Boolean)
          .some((f) => String(f).toLowerCase().includes(q))
      );
    }
    if (status && status !== 'All') {
      items = items.filter((h) => h.status === status);
    }
    if (campaignId && campaignId !== 'All') {
      items = items.filter((h) => String(h.campaignId) === String(campaignId));
    }

    return res.json({ success: true, data: items });
  } catch (err) {
    return next(err);
  }
}

async function exportHistory(req, res, next) {
  try {
    const items = await repos.history.find({}, { sort: { sentAt: -1 } });
    const csv = toCsv(items, [
      { key: 'buyerName', label: 'Buyer' },
      { key: 'companyName', label: 'Company' },
      { key: 'email', label: 'Email Address' },
      { key: 'campaignName', label: 'Campaign Name' },
      { key: 'sentAt', label: 'Date' },
      { key: 'status', label: 'Sending Status' },
      { key: 'subject', label: 'Email Subject' },
      { key: 'attachmentName', label: 'Attachment Name' },
    ]);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="email_history.csv"');
    return res.send(csv);
  } catch (err) {
    return next(err);
  }
}

async function markHistoryReplied(req, res, next) {
  try {
    const item = await repos.history.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'History record not found.' });
    const updated = await repos.history.updateById(item._id, { status: 'replied' });
    if (item.buyerId) {
      await repos.buyers.updateById(item.buyerId, { responseStatus: 'replied' });
    }
    if (item.campaignId) {
      const camp = await repos.campaigns.findById(item.campaignId);
      if (camp) {
        const repliedCount = await repos.history.count({
          campaignId: String(item.campaignId),
          status: 'replied',
        });
        await repos.campaigns.updateById(camp._id, { responseCount: repliedCount });
      }
    }
    return res.json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
}

async function duplicatesOverview(req, res, next) {
  try {
    const data = await getDuplicateOverview();
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function checkDuplicateEmail(req, res, next) {
  try {
    const email = req.query.email || req.body?.email || '';
    const data = await checkEmailStatus(email);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function updateDuplicateLogStatus(req, res, next) {
  try {
    const { status } = req.body || {};
    if (!['pending_review', 'resolved', 'ignored'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }
    const updated = await repos.duplicates.updateById(req.params.id, { status });
    if (!updated) return res.status(404).json({ success: false, message: 'Duplicate record not found.' });
    return res.json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
}

async function addSuppression(req, res, next) {
  try {
    const { email, reason = 'Manual suppression' } = req.body || {};
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      return res.status(400).json({ success: false, message: 'Valid email is required.' });
    }
    const saved = await repos.suppressions.upsertOne(
      { normalizedEmail },
      { email: email.trim(), normalizedEmail, reason, source: 'User' }
    );
    const buyer = await repos.buyers.findOne({ normalizedEmail });
    if (buyer) await repos.buyers.updateById(buyer._id, { optedOut: true });
    return res.status(201).json({ success: true, data: saved });
  } catch (err) {
    return next(err);
  }
}

async function removeSuppression(req, res, next) {
  try {
    const removed = await repos.suppressions.deleteById(req.params.id);
    if (!removed) return res.status(404).json({ success: false, message: 'Suppression entry not found.' });
    const buyer = await repos.buyers.findOne({ normalizedEmail: removed.normalizedEmail });
    if (buyer) await repos.buyers.updateById(buyer._id, { optedOut: false });
    return res.json({ success: true, message: 'Removed from suppression list.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getHistory,
  exportHistory,
  markHistoryReplied,
  duplicatesOverview,
  checkDuplicateEmail,
  updateDuplicateLogStatus,
  addSuppression,
  removeSuppression,
};
