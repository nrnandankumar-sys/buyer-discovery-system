const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');
const XLSX = require('xlsx');
const { normalizeEmail } = require('../utils/normalize');
const { repos } = require('./dataService');

const COLUMN_ALIASES = {
  buyerName: ['buyer name', 'buyer', 'contact name', 'contact', 'name', 'full name', 'person'],
  companyName: ['company name', 'company', 'organization', 'business', 'business name', 'firm'],
  email: ['email', 'email address', 'e-mail', 'mail', 'contact email', 'work email'],
  phone: ['phone', 'phone number', 'telephone', 'tel', 'mobile', 'contact number'],
  website: ['website', 'url', 'web', 'domain', 'site'],
  country: ['country', 'nation', 'region', 'market'],
  city: ['city', 'town', 'location'],
  businessCategory: ['business category', 'category', 'type', 'buyer type', 'segment'],
  productInterest: ['product interest', 'product', 'products', 'interest', 'focus'],
  companyDescription: ['company description', 'description', 'about', 'notes', 'summary'],
  dataSource: ['data source', 'source', 'origin', 'channel'],
};

function mapHeaderToField(header) {
  const cleaned = String(header || '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ');
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    if (aliases.includes(cleaned)) return field;
  }
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    if (aliases.some((a) => cleaned.includes(a))) return field;
  }
  return null;
}

function normalizeRow(rawRow, defaultSource = 'CSV/Excel Import') {
  const record = {
    buyerName: '',
    companyName: '',
    email: '',
    phone: '',
    website: '',
    country: '',
    city: '',
    businessCategory: 'Importers',
    productInterest: '',
    companyDescription: '',
    dataSource: defaultSource,
  };

  for (const [key, val] of Object.entries(rawRow || {})) {
    const field = mapHeaderToField(key);
    if (field && val !== undefined && val !== null) {
      const str = String(val).trim();
      if (str && !record[field]) {
        record[field] = str;
      }
    }
  }

  if (!record.buyerName && record.companyName) record.buyerName = 'Procurement Team';
  if (!record.companyName && record.buyerName) record.companyName = record.buyerName;
  record.normalizedEmail = normalizeEmail(record.email);
  return record;
}

function parseUploadedFile(filePath, originalName) {
  const ext = path.extname(originalName || filePath).toLowerCase();
  let rawRows = [];

  if (ext === '.csv') {
    const content = fs.readFileSync(filePath, 'utf8');
    rawRows = parse(content, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
      relax_column_count: true,
    });
  } else if (ext === '.xlsx' || ext === '.xls') {
    const workbook = XLSX.readFile(filePath);
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) return [];
    const sheet = workbook.Sheets[firstSheetName];
    rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  } else {
    throw new Error(`Unsupported file extension: ${ext}`);
  }

  return rawRows
    .map((row) => normalizeRow(row, ext === '.csv' ? 'CSV Import' : 'Excel Import'))
    .filter((r) => r.email || r.companyName || r.buyerName);
}

async function importStructuredRecords(records, { skipDuplicates = true } = {}) {
  const existingBuyers = await repos.buyers.find({});
  const existingEmails = new Set(
    existingBuyers.map((b) => normalizeEmail(b.normalizedEmail || b.email))
  );
  const suppressedList = await repos.suppressions.find({});
  const suppressedEmails = new Set(suppressedList.map((s) => normalizeEmail(s.normalizedEmail || s.email)));

  const seenInBatch = new Set();
  const inserted = [];
  const duplicates = [];
  const invalidMissingEmail = [];
  const suppressed = [];

  for (const raw of records) {
    const normalizedEmail = normalizeEmail(raw.email);
    if (!normalizedEmail) {
      invalidMissingEmail.push({ ...raw, reason: 'Missing email address' });
      continue;
    }

    if (suppressedEmails.has(normalizedEmail)) {
      suppressed.push({ ...raw, reason: 'Email is on the suppression / opt-out list' });
      await repos.duplicates.create({
        normalizedEmail,
        email: raw.email,
        buyerName: raw.buyerName || '',
        companyName: raw.companyName || '',
        source: raw.dataSource || 'Import',
        reason: 'Suppressed / Opt-out email skipped during import',
        status: 'pending_review',
      });
      continue;
    }

    if (existingEmails.has(normalizedEmail) || seenInBatch.has(normalizedEmail)) {
      const reason = seenInBatch.has(normalizedEmail)
        ? 'Duplicate inside uploaded file'
        : 'Email already exists in buyer database';
      duplicates.push({ ...raw, reason });
      await repos.duplicates.create({
        normalizedEmail,
        email: raw.email,
        buyerName: raw.buyerName || '',
        companyName: raw.companyName || '',
        source: raw.dataSource || 'Import',
        reason,
        status: 'pending_review',
      });
      if (skipDuplicates) continue;
    }

    seenInBatch.add(normalizedEmail);
    existingEmails.add(normalizedEmail);

    try {
      const created = await repos.buyers.create({
        buyerName: raw.buyerName || 'Procurement Team',
        companyName: raw.companyName || 'Unknown Company',
        email: raw.email.trim(),
        normalizedEmail,
        phone: raw.phone || '',
        website: raw.website || '',
        country: raw.country || '',
        city: raw.city || '',
        businessCategory: raw.businessCategory || 'Importers',
        productInterest: raw.productInterest || '',
        companyDescription: raw.companyDescription || '',
        dataSource: raw.dataSource || 'CSV Import',
        validationStatus: 'pending',
        aiCategory: 'Unclassified',
        aiConfidence: 0,
        isDuplicate: false,
        optedOut: false,
        responseStatus: 'none',
      });
      inserted.push(created);
    } catch (err) {
      if (err.code === 11000) {
        duplicates.push({ ...raw, reason: 'Duplicate email prevented by database index' });
      } else {
        invalidMissingEmail.push({ ...raw, reason: err.message });
      }
    }
  }

  return {
    insertedCount: inserted.length,
    duplicateCount: duplicates.length,
    suppressedCount: suppressed.length,
    missingEmailCount: invalidMissingEmail.length,
    inserted,
    duplicates,
    suppressed,
    missingEmail: invalidMissingEmail,
  };
}

function buildExcelBuffer(rows, sheetName = 'Buyers') {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

module.exports = {
  parseUploadedFile,
  importStructuredRecords,
  buildExcelBuffer,
};
