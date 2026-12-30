const { repos } = require('../services/dataService');
const { getConnectionStatus, sendEmail } = require('../services/gmailService');
const { getPdfWithPath } = require('../services/pdfService');
const { interpolateTemplate, normalizeEmail } = require('../utils/normalize');
const { validateRequiredFields } = require('../utils/validators');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function listCampaigns(req, res, next) {
  try {
    const campaigns = await repos.campaigns.find({}, { sort: { createdAt: -1 } });
    return res.json({ success: true, data: campaigns });
  } catch (err) {
    return next(err);
  }
}

async function createCampaign(req, res, next) {
  try {
    const body = req.body || {};
    const missing = validateRequiredFields(body, ['name', 'subject', 'bodyTemplate']);
    if (missing.length) {
      return res.status(400).json({ success: false, message: `Missing fields: ${missing.join(', ')}` });
    }
    const gmailStatus = await getConnectionStatus();
    let pdfName = '';
    if (body.pdfId) {
      const pdf = await repos.pdfs.findById(body.pdfId);
      pdfName = pdf?.originalFilename || '';
    }
    const campaign = await repos.campaigns.create({
      name: String(body.name).trim(),
      subject: String(body.subject).trim(),
      bodyTemplate: String(body.bodyTemplate),
      productName: body.productName || '',
      businessIntro: body.businessIntro || process.env.DEFAULT_BUSINESS_INTRO || '',
      pdfId: body.pdfId || null,
      pdfName,
      recipientIds: Array.isArray(body.recipientIds) ? body.recipientIds.map(String) : [],
      sendMode: gmailStatus.connected ? 'gmail_api' : 'demo_simulated',
      status: 'draft',
      sentCount: 0,
      failedCount: 0,
      skippedDuplicateCount: 0,
      skippedSuppressedCount: 0,
      responseCount: 0,
      confirmedByUser: false,
      sentAt: null,
    });
    return res.status(201).json({ success: true, data: campaign });
  } catch (err) {
    return next(err);
  }
}

async function sendCampaign(req, res, next) {
  try {
    const { confirmed, recipientIds, allowResend = false } = req.body || {};
    if (!confirmed) {
      return res.status(400).json({
        success: false,
        message: 'Explicit user confirmation is required before sending any email campaign.',
      });
    }

    const campaign = await repos.campaigns.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }

    const targetIds =
      Array.isArray(recipientIds) && recipientIds.length > 0
        ? recipientIds.map(String)
        : campaign.recipientIds || [];

    if (!targetIds.length) {
      return res.status(400).json({ success: false, message: 'Select at least one recipient buyer.' });
    }

    const maxBatch = Number(process.env.MAX_BATCH_SEND_SIZE || 25);
    if (targetIds.length > maxBatch) {
      return res.status(400).json({
        success: false,
        message: `Controlled batch limit exceeded. Maximum ${maxBatch} recipients per send batch to respect Gmail quotas and anti-spam limits.`,
      });
    }

    const gmailStatus = await getConnectionStatus();
    const sendMode = gmailStatus.connected ? 'gmail_api' : 'demo_simulated';
    const sendDelayMs = sendMode === 'gmail_api' ? Number(process.env.SEND_DELAY_MS || 800) : 50;

    let attachment = null;
    if (campaign.pdfId) {
      const pdfInfo = await getPdfWithPath(campaign.pdfId);
      if (pdfInfo && pdfInfo.exists) {
        attachment = {
          path: pdfInfo.fullPath,
          filename: pdfInfo.pdf.originalFilename,
        };
      }
    }

    const suppressions = await repos.suppressions.find({});
    const suppressionSet = new Set(suppressions.map((s) => normalizeEmail(s.normalizedEmail || s.email)));

    const unsubBase =
      process.env.UNSUBSCRIBE_BASE_URL || 'http://localhost:5000/api/campaigns/unsubscribe';

    let sentCount = 0;
    let failedCount = 0;
    let skippedDuplicateCount = 0;
    let skippedSuppressedCount = 0;
    const outcomes = [];

    await repos.campaigns.updateById(campaign._id, {
      status: 'sending',
      confirmedByUser: true,
      sendMode,
      recipientIds: targetIds,
    });

    for (const id of targetIds) {
      const buyer = await repos.buyers.findById(id);
      if (!buyer) continue;
      const normalizedEmail = normalizeEmail(buyer.normalizedEmail || buyer.email);

      const vars = {
        buyerName: buyer.buyerName || 'Valued Partner',
        companyName: buyer.companyName || 'your company',
        country: buyer.country || 'your region',
        productName: campaign.productName || buyer.productInterest || 'our product range',
        businessIntro:
          campaign.businessIntro ||
          process.env.DEFAULT_BUSINESS_INTRO ||
          'We are an international exporter delivering quality products worldwide.',
      };

      const subject = interpolateTemplate(campaign.subject, vars);
      const renderedBody =
        interpolateTemplate(campaign.bodyTemplate, vars) +
        `\n\n---\n${process.env.COMPANY_NAME || 'TradePulse Global Exports'} | ${process.env.COMPANY_ADDRESS || ''}\nTo opt out of future emails: ${unsubBase}?email=${encodeURIComponent(normalizedEmail)}`;

      // Check suppression list & opt-out
      if (buyer.optedOut || suppressionSet.has(normalizedEmail)) {
        skippedSuppressedCount++;
        const rec = await repos.history.create({
          campaignId: String(campaign._id),
          campaignName: campaign.name,
          buyerId: String(buyer._id),
          buyerName: buyer.buyerName,
          companyName: buyer.companyName,
          email: buyer.email,
          normalizedEmail,
          subject,
          renderedBody,
          attachmentName: attachment?.filename || '',
          status: 'skipped_suppressed',
          errorMessage: 'Recipient is on suppression/opt-out list.',
          sentAt: new Date().toISOString(),
        });
        outcomes.push(rec);
        continue;
      }

      // Check invalid email
      if (buyer.validationStatus === 'invalid') {
        failedCount++;
        const rec = await repos.history.create({
          campaignId: String(campaign._id),
          campaignName: campaign.name,
          buyerId: String(buyer._id),
          buyerName: buyer.buyerName,
          companyName: buyer.companyName,
          email: buyer.email,
          normalizedEmail,
          subject,
          renderedBody,
          attachmentName: attachment?.filename || '',
          status: 'failed',
          errorMessage: 'Blocked: email failed validation checks.',
          sentAt: new Date().toISOString(),
        });
        outcomes.push(rec);
        continue;
      }

      // Check duplicate sending history
      if (!allowResend) {
        const prev = await repos.history.findOne({
          normalizedEmail,
          status: { $in: ['sent', 'demo_simulated', 'replied'] },
        });
        if (prev) {
          skippedDuplicateCount++;
          await repos.duplicates.create({
            normalizedEmail,
            email: buyer.email,
            buyerName: buyer.buyerName,
            companyName: buyer.companyName,
            source: `Campaign: ${campaign.name}`,
            reason: `Prevented repeat send (previously contacted in "${prev.campaignName}")`,
            status: 'pending_review',
          });
          const rec = await repos.history.create({
            campaignId: String(campaign._id),
            campaignName: campaign.name,
            buyerId: String(buyer._id),
            buyerName: buyer.buyerName,
            companyName: buyer.companyName,
            email: buyer.email,
            normalizedEmail,
            subject,
            renderedBody,
            attachmentName: attachment?.filename || '',
            status: 'skipped_duplicate',
            errorMessage: `Skipped duplicate send (already contacted in "${prev.campaignName}")`,
            sentAt: new Date().toISOString(),
          });
          outcomes.push(rec);
          continue;
        }
      }

      try {
        const delivery = await sendEmail({
          to: buyer.email,
          subject,
          textBody: renderedBody,
          attachment,
        });
        sentCount++;
        const now = new Date().toISOString();
        const rec = await repos.history.create({
          campaignId: String(campaign._id),
          campaignName: campaign.name,
          buyerId: String(buyer._id),
          buyerName: buyer.buyerName,
          companyName: buyer.companyName,
          email: buyer.email,
          normalizedEmail,
          subject,
          renderedBody,
          attachmentName: attachment?.filename || '',
          status: delivery.status,
          providerMessageId: delivery.providerMessageId,
          sentAt: now,
        });
        await repos.buyers.updateById(buyer._id, { lastEmailedAt: now });
        outcomes.push(rec);
      } catch (err) {
        failedCount++;
        const rec = await repos.history.create({
          campaignId: String(campaign._id),
          campaignName: campaign.name,
          buyerId: String(buyer._id),
          buyerName: buyer.buyerName,
          companyName: buyer.companyName,
          email: buyer.email,
          normalizedEmail,
          subject,
          renderedBody,
          attachmentName: attachment?.filename || '',
          status: 'failed',
          errorMessage: err.message,
          sentAt: new Date().toISOString(),
        });
        outcomes.push(rec);
      }

      if (sendDelayMs > 0) await sleep(sendDelayMs);
    }

    const updatedCampaign = await repos.campaigns.updateById(campaign._id, {
      status: failedCount > 0 && sentCount > 0 ? 'partial' : 'completed',
      sentCount,
      failedCount,
      skippedDuplicateCount,
      skippedSuppressedCount,
      sentAt: new Date().toISOString(),
    });

    return res.json({
      success: true,
      data: {
        mode: sendMode,
        honestNotice:
          sendMode === 'gmail_api'
            ? 'Emails were submitted via your connected Gmail API account.'
            : 'Demo Simulation Mode: Gmail OAuth is not connected, so NO real emails were transmitted. Records are logged honestly as demo_simulated.',
        campaign: updatedCampaign,
        summary: {
          sentCount,
          failedCount,
          skippedDuplicateCount,
          skippedSuppressedCount,
        },
        outcomes,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteCampaign(req, res, next) {
  try {
    const removed = await repos.campaigns.deleteById(req.params.id);
    if (!removed) return res.status(404).json({ success: false, message: 'Campaign not found.' });
    return res.json({ success: true, message: 'Campaign deleted.' });
  } catch (err) {
    return next(err);
  }
}

async function unsubscribe(req, res) {
  const email = normalizeEmail(req.query.email || '');
  if (!email) {
    return res.status(400).send('Invalid unsubscribe link.');
  }
  await repos.suppressions.upsertOne(
    { normalizedEmail: email },
    { email, normalizedEmail: email, reason: 'Opt-out link clicked', source: 'Email Opt-out' }
  );
  const buyer = await repos.buyers.findOne({ normalizedEmail: email });
  if (buyer) {
    await repos.buyers.updateById(buyer._id, { optedOut: true });
  }
  return res.send(
    `<!doctype html><html><body style="font-family:sans-serif;padding:40px;color:#0f2342"><h2>Unsubscribed</h2><p><strong>${email}</strong> has been added to our suppression list and will not receive future campaign emails.</p></body></html>`
  );
}

module.exports = {
  listCampaigns,
  createCampaign,
  sendCampaign,
  deleteCampaign,
  unsubscribe,
};
