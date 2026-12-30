const { repos } = require('../services/dataService');
const { getDbState } = require('../config/db');
const { isGeminiConfigured } = require('../services/geminiService');
const { getConnectionStatus } = require('../services/gmailService');
const { isSearchApiConfigured } = require('../services/discoveryService');

function groupCount(items, keyFn) {
  const counts = {};
  for (const item of items) {
    const k = keyFn(item) || 'Unspecified';
    counts[k] = (counts[k] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

async function getAnalyticsDashboard(req, res, next) {
  try {
    const [buyers, history, campaigns, duplicateLogs, suppressions, pdfs] = await Promise.all([
      repos.buyers.find({}),
      repos.history.find({}),
      repos.campaigns.find({}, { sort: { createdAt: -1 } }),
      repos.duplicates.find({}),
      repos.suppressions.find({}),
      repos.pdfs.find({}),
    ]);

    const countriesSet = new Set(buyers.map((b) => b.country).filter(Boolean));
    const validatedCount = buyers.filter((b) => b.validationStatus === 'valid_format_mx').length;
    const invalidCount = buyers.filter((b) => b.validationStatus === 'invalid').length;
    const unknownCount = buyers.filter((b) => b.validationStatus === 'unknown').length;
    const pendingValidationCount = buyers.filter((b) => b.validationStatus === 'pending').length;
    const aiClassifiedCount = buyers.filter(
      (b) => b.aiCategory && b.aiCategory !== 'Unclassified'
    ).length;

    const sentLiveCount = history.filter((h) => h.status === 'sent').length;
    const sentDemoCount = history.filter((h) => h.status === 'demo_simulated').length;
    const repliedCount = history.filter((h) => h.status === 'replied').length;

    const kpis = {
      totalBuyers: buyers.length,
      totalCountries: countriesSet.size,
      validatedEmails: validatedCount,
      invalidEmails: invalidCount,
      unknownEmails: unknownCount,
      pendingEmails: pendingValidationCount,
      aiClassifiedBuyers: aiClassifiedCount,
      emailsSent: sentLiveCount + sentDemoCount + repliedCount,
      emailsSentLive: sentLiveCount,
      emailsSentDemo: sentDemoCount,
      emailResponses: repliedCount,
      duplicateRecords: duplicateLogs.length,
      suppressionCount: suppressions.length,
      pdfCount: pdfs.length,
      campaignCount: campaigns.length,
    };

    const buyersByCountry = groupCount(buyers, (b) => b.country).slice(0, 10);
    const buyersByCategory = groupCount(buyers, (b) => b.businessCategory);
    const buyersBySource = groupCount(buyers, (b) => b.dataSource);
    const emailValidationStatus = [
      { name: 'Valid Format/MX', value: validatedCount },
      { name: 'Unknown / Demo', value: unknownCount },
      { name: 'Invalid', value: invalidCount },
      { name: 'Pending', value: pendingValidationCount },
    ].filter((d) => d.value > 0);
    const aiClassificationDistribution = groupCount(buyers, (b) => b.aiCategory || 'Unclassified');

    const campaignPerformance = campaigns.slice(0, 8).map((c) => ({
      name: c.name.length > 22 ? c.name.slice(0, 22) + '…' : c.name,
      sent: c.sentCount || 0,
      responses: c.responseCount || 0,
      skipped: (c.skippedDuplicateCount || 0) + (c.skippedSuppressedCount || 0),
      failed: c.failedCount || 0,
    }));

    return res.json({
      success: true,
      data: {
        kpis,
        charts: {
          buyersByCountry,
          buyersByCategory,
          buyersBySource,
          emailValidationStatus,
          aiClassificationDistribution,
          campaignPerformance,
        },
        recentBuyers: buyers.slice(-6).reverse(),
        recentHistory: history.slice(-6).reverse(),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getSettings(req, res, next) {
  try {
    const profileDoc = await repos.settings.findOne({ key: 'company_profile' });
    const gmailStatus = await getConnectionStatus();
    const dbState = getDbState();

    return res.json({
      success: true,
      data: {
        profile: profileDoc?.value || {
          companyName: process.env.COMPANY_NAME || 'TradePulse Global Exports',
          companyAddress: process.env.COMPANY_ADDRESS || '',
          defaultBusinessIntro: process.env.DEFAULT_BUSINESS_INTRO || '',
          contactEmail: '',
          website: '',
          maxBatchSize: Number(process.env.MAX_BATCH_SEND_SIZE || 25),
        },
        integrations: {
          database: {
            mode: dbState.mode,
            connected: dbState.connected,
            note:
              dbState.mode === 'mongodb'
                ? 'Connected to MongoDB via Mongoose.'
                : `Demo Storage Mode active (JSON persistence). Reason: ${dbState.lastError || 'MONGO_URI unavailable'}`,
          },
          gemini: {
            configured: isGeminiConfigured(),
            model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
            mode: isGeminiConfigured() ? 'live' : 'demo',
          },
          gmail: gmailStatus,
          searchApi: {
            configured: isSearchApiConfigured(),
            mode: isSearchApiConfigured() ? 'live' : 'demo',
          },
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const {
      companyName,
      companyAddress,
      defaultBusinessIntro,
      contactEmail,
      website,
      maxBatchSize,
    } = req.body || {};

    const updated = await repos.settings.upsertOne(
      { key: 'company_profile' },
      {
        value: {
          companyName: String(companyName || 'TradePulse Global Exports').trim(),
          companyAddress: String(companyAddress || '').trim(),
          defaultBusinessIntro: String(defaultBusinessIntro || '').trim(),
          contactEmail: String(contactEmail || '').trim(),
          website: String(website || '').trim(),
          maxBatchSize: Math.max(1, Math.min(100, Number(maxBatchSize) || 25)),
        },
      }
    );
    return res.json({ success: true, data: updated.value });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getAnalyticsDashboard, getSettings, updateSettings };
