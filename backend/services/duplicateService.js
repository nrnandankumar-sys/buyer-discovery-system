const { repos } = require('./dataService');
const { normalizeEmail } = require('../utils/normalize');

async function checkEmailStatus(email) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) {
    return {
      normalizedEmail: '',
      existsInBuyers: false,
      suppressed: false,
      sentHistoryCount: 0,
      lastSentAt: null,
    };
  }

  const buyer = await repos.buyers.findOne({ normalizedEmail });
  const suppression = await repos.suppressions.findOne({ normalizedEmail });
  const history = await repos.history.find(
    { normalizedEmail, status: { $in: ['sent', 'demo_simulated', 'replied'] } },
    { sort: { sentAt: -1 } }
  );

  return {
    normalizedEmail,
    existsInBuyers: Boolean(buyer),
    buyerId: buyer?._id || null,
    suppressed: Boolean(suppression),
    suppressionReason: suppression?.reason || null,
    sentHistoryCount: history.length,
    lastSentAt: history[0]?.sentAt || null,
    recentCampaigns: history.slice(0, 5).map((h) => ({
      campaignName: h.campaignName,
      status: h.status,
      sentAt: h.sentAt,
    })),
  };
}

async function getDuplicateOverview() {
  const duplicateLogs = await repos.duplicates.find({}, { sort: { createdAt: -1 } });
  const suppressions = await repos.suppressions.find({}, { sort: { createdAt: -1 } });
  const buyers = await repos.buyers.find({});

  const counts = new Map();
  for (const b of buyers) {
    const key = normalizeEmail(b.normalizedEmail || b.email);
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  const repeatedInBuyers = Array.from(counts.entries())
    .filter(([, cnt]) => cnt > 1)
    .map(([email, count]) => ({ normalizedEmail: email, count }));

  return {
    duplicateLogCount: duplicateLogs.length,
    pendingReviewCount: duplicateLogs.filter((d) => d.status === 'pending_review').length,
    suppressionCount: suppressions.length,
    repeatedInBuyers,
    duplicateLogs,
    suppressions,
  };
}

module.exports = { checkEmailStatus, getDuplicateOverview };
