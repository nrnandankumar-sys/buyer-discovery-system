const dns = require('dns').promises;
const { repos } = require('./dataService');
const { normalizeEmail } = require('../utils/normalize');
const {
  isValidEmailSyntax,
  getDomain,
  isDisposableDomain,
  isRoleBased,
} = require('../utils/validators');

const MAILBOX_DISCLAIMER =
  'Syntax and MX checks verify address format and domain mail routing only. They do not confirm that a specific mailbox exists or accepts messages.';

async function lookupMxRecords(domain) {
  try {
    const records = await Promise.race([
      dns.resolveMx(domain),
      new Promise((_, reject) => setTimeout(() => reject(new Error('DNS_TIMEOUT')), 2500)),
    ]);
    const sorted = (records || []).sort((a, b) => a.priority - b.priority);
    return {
      found: sorted.length > 0,
      records: sorted.map((r) => `${r.exchange} (pri ${r.priority})`),
      error: null,
    };
  } catch (err) {
    // Distinguish explicit non-existent domain from network/sandbox DNS unavailability
    const code = err.code || err.message;
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'NXDOMAIN') {
      return { found: false, records: [], error: code };
    }
    return { found: null, records: [], error: code || 'DNS lookup unavailable' };
  }
}

async function validateSingleEmail({ email, buyerId = null, duplicateCountMap = null, suppressionSet = null }) {
  const normalizedEmail = normalizeEmail(email);
  const syntaxValid = isValidEmailSyntax(normalizedEmail);
  const domain = getDomain(normalizedEmail);
  const domainValid = Boolean(domain && domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.'));
  const disposable = domainValid ? isDisposableDomain(domain) : false;
  const roleBased = syntaxValid ? isRoleBased(normalizedEmail) : false;

  let isDuplicate = false;
  if (duplicateCountMap) {
    isDuplicate = (duplicateCountMap.get(normalizedEmail) || 0) > 1;
  } else if (normalizedEmail) {
    const matches = await repos.buyers.find({ normalizedEmail });
    isDuplicate = buyerId
      ? matches.some((m) => String(m._id) !== String(buyerId))
      : matches.length > 0;
  }

  let isSuppressed = false;
  if (suppressionSet) {
    isSuppressed = suppressionSet.has(normalizedEmail);
  } else if (normalizedEmail) {
    const sup = await repos.suppressions.findOne({ normalizedEmail });
    isSuppressed = Boolean(sup);
  }

  let mxResult = { found: null, records: [], error: null };
  let status = 'invalid';
  let note = MAILBOX_DISCLAIMER;

  if (!syntaxValid || !domainValid) {
    status = 'invalid';
    note = 'Invalid email syntax or malformed domain name.';
  } else if (disposable) {
    status = 'invalid';
    note = 'Disposable/temporary email domain detected.';
  } else if (domain.endsWith('-demo.de') || domain.endsWith('-demo.it') || domain.endsWith('-demo.jp') || domain.endsWith('-demo.co.uk') || domain.endsWith('-demo.ae') || domain.endsWith('-demo.fr') || domain.endsWith('-demo.com') || domain.endsWith('-demo.nl') || domain.endsWith('-demo.com.au') || domain.endsWith('-demo.se') || domain.endsWith('.example') || domain === 'example.com') {
    status = 'unknown';
    mxResult = { found: null, records: [], error: 'DEMO_DOMAIN' };
    note = 'Sample/demo domain: syntax is valid, but live MX verification is not applicable. ' + MAILBOX_DISCLAIMER;
  } else {
    mxResult = await lookupMxRecords(domain);
    if (mxResult.found === true) {
      status = 'valid_format_mx';
      note = `Syntax valid and ${mxResult.records.length} MX record(s) found. ${MAILBOX_DISCLAIMER}`;
    } else if (mxResult.found === false) {
      status = 'invalid';
      note = `Domain "${domain}" has no MX records (${mxResult.error}).`;
    } else {
      status = 'unknown';
      note = `Syntax valid, but MX lookup could not be completed (${mxResult.error}). ${MAILBOX_DISCLAIMER}`;
    }
  }

  const record = await repos.validations.upsertOne(
    { normalizedEmail: normalizedEmail || `invalid:${email}` },
    {
      buyerId: buyerId ? String(buyerId) : null,
      email: email || '',
      normalizedEmail,
      syntaxValid,
      domainValid,
      domain,
      mxFound: mxResult.found,
      mxRecords: mxResult.records,
      isDisposable: disposable,
      isRoleBased: roleBased,
      isDuplicate,
      isSuppressed,
      status,
      mailboxVerificationNote: note,
      checkedAt: new Date().toISOString(),
    }
  );

  if (buyerId) {
    await repos.buyers.updateById(buyerId, {
      validationStatus: status,
      validationNote: note,
      isDuplicate,
    });
  }

  return record;
}

async function validateBuyersBatch(buyerIds = null) {
  const allBuyers = await repos.buyers.find({});
  const duplicateCountMap = new Map();
  for (const b of allBuyers) {
    const key = normalizeEmail(b.normalizedEmail || b.email);
    duplicateCountMap.set(key, (duplicateCountMap.get(key) || 0) + 1);
  }
  const suppressions = await repos.suppressions.find({});
  const suppressionSet = new Set(suppressions.map((s) => normalizeEmail(s.normalizedEmail || s.email)));

  const targets =
    Array.isArray(buyerIds) && buyerIds.length > 0
      ? allBuyers.filter((b) => buyerIds.includes(String(b._id)))
      : allBuyers;

  const results = [];
  for (const buyer of targets) {
    const res = await validateSingleEmail({
      email: buyer.email,
      buyerId: buyer._id,
      duplicateCountMap,
      suppressionSet,
    });
    results.push(res);
  }

  const summary = {
    total: results.length,
    validFormatMx: results.filter((r) => r.status === 'valid_format_mx').length,
    invalid: results.filter((r) => r.status === 'invalid').length,
    unknown: results.filter((r) => r.status === 'unknown').length,
    duplicates: results.filter((r) => r.isDuplicate).length,
    suppressed: results.filter((r) => r.isSuppressed).length,
    disclaimer: MAILBOX_DISCLAIMER,
  };

  return { summary, results };
}

module.exports = {
  validateSingleEmail,
  validateBuyersBatch,
  MAILBOX_DISCLAIMER,
};
