const crypto = require('crypto');

function normalizeEmail(email) {
  if (!email || typeof email !== 'string') return '';
  return email.trim().toLowerCase();
}

function sanitizeFilename(name) {
  if (!name || typeof name !== 'string') return 'file';
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_').slice(0, 120);
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Prevent CSV formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function toCsv(rows, columns) {
  const header = columns.map((c) => escapeCsvCell(c.label)).join(',');
  const lines = rows.map((row) =>
    columns
      .map((c) => {
        const val = typeof c.value === 'function' ? c.value(row) : row[c.key];
        return escapeCsvCell(val);
      })
      .join(',')
  );
  return [header, ...lines].join('\r\n');
}

function generateId() {
  return crypto.randomBytes(12).toString('hex');
}

function escapePdfText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, ' ');
}

/**
 * Generates a clean, standards-compliant single-page PDF buffer for the sample
 * product presentation catalogue so PDF preview & email attachments work out of the box.
 */
function buildSamplePdfBuffer({ title, subtitle, companyName, items = [], contactLine }) {
  const lines = [];
  lines.push('BT');
  lines.push('/F1 20 Tf');
  lines.push('50 760 Td');
  lines.push(`(${escapePdfText(title)}) Tj`);
  lines.push('0 -24 Td');
  lines.push('/F1 12 Tf');
  lines.push(`(${escapePdfText(subtitle)}) Tj`);
  lines.push('0 -28 Td');
  lines.push('/F1 13 Tf');
  lines.push(`(${escapePdfText(companyName)}) Tj`);
  lines.push('0 -24 Td');
  lines.push('/F1 10 Tf');
  for (const item of items) {
    lines.push(`(${escapePdfText(item)}) Tj`);
    lines.push('0 -18 Td');
  }
  lines.push('0 -16 Td');
  lines.push('/F1 10 Tf');
  lines.push(`(${escapePdfText(contactLine)}) Tj`);
  lines.push('ET');

  const streamContent = lines.join('\n');
  const streamLen = Buffer.byteLength(streamContent, 'utf8');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

function interpolateTemplate(template, vars = {}) {
  if (!template) return '';
  return String(template).replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => {
    const val = vars[key];
    return val !== undefined && val !== null && String(val).trim() !== '' ? String(val) : '';
  });
}

module.exports = {
  normalizeEmail,
  sanitizeFilename,
  escapeCsvCell,
  toCsv,
  generateId,
  buildSamplePdfBuffer,
  interpolateTemplate,
};
