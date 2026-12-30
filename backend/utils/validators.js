const { normalizeEmail } = require('./normalize');

const EMAIL_SYNTAX_REGEX =
  /^(?=.{3,254}$)(?=.{1,64}@)[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'guerrillamail.com',
  'tempmail.com',
  '10minutemail.com',
  'yopmail.com',
  'trashmail.com',
  'throwawaymail.com',
  'sharklasers.com',
  'dispostable.com',
]);

const ROLE_PREFIXES = new Set([
  'info',
  'sales',
  'contact',
  'admin',
  'support',
  'hello',
  'office',
  'enquiries',
  'inquiries',
  'export',
  'import',
  'orders',
  'procurement',
  'purchasing',
]);

function isValidEmailSyntax(email) {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  if (normalized.includes('..')) return false;
  return EMAIL_SYNTAX_REGEX.test(normalized);
}

function getDomain(email) {
  const normalized = normalizeEmail(email);
  const parts = normalized.split('@');
  return parts.length === 2 ? parts[1] : '';
}

function isDisposableDomain(domain) {
  return DISPOSABLE_DOMAINS.has(String(domain || '').toLowerCase());
}

function isRoleBased(email) {
  const normalized = normalizeEmail(email);
  const local = normalized.split('@')[0] || '';
  return ROLE_PREFIXES.has(local);
}

function validateRequiredFields(obj, fields) {
  const missing = [];
  for (const field of fields) {
    if (obj[field] === undefined || obj[field] === null || String(obj[field]).trim() === '') {
      missing.push(field);
    }
  }
  return missing;
}

module.exports = {
  isValidEmailSyntax,
  getDomain,
  isDisposableDomain,
  isRoleBased,
  validateRequiredFields,
};
