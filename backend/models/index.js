const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'user'], default: 'user' },
    companyName: { type: String, default: 'TradePulse Global Exports' },
  },
  { timestamps: true }
);

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    normalizedName: { type: String, required: true, index: true },
    website: { type: String, default: '' },
    country: { type: String, default: '', index: true },
    city: { type: String, default: '' },
    businessCategory: { type: String, default: 'Importer', index: true },
    description: { type: String, default: '' },
    source: { type: String, default: 'Manual Entry' },
  },
  { timestamps: true }
);

const buyerSchema = new mongoose.Schema(
  {
    buyerName: { type: String, required: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
    email: { type: String, required: true, trim: true },
    normalizedEmail: { type: String, required: true, unique: true, index: true },
    phone: { type: String, default: '' },
    website: { type: String, default: '' },
    country: { type: String, default: '', index: true },
    city: { type: String, default: '' },
    businessCategory: { type: String, default: 'Importer', index: true },
    productInterest: { type: String, default: '' },
    companyDescription: { type: String, default: '' },
    dataSource: { type: String, default: 'Manual Entry', index: true },
    validationStatus: {
      type: String,
      enum: ['pending', 'valid_format_mx', 'invalid', 'unknown'],
      default: 'pending',
      index: true,
    },
    validationNote: { type: String, default: '' },
    aiCategory: { type: String, default: 'Unclassified', index: true },
    aiConfidence: { type: Number, default: 0 },
    aiRelevance: { type: String, default: '' },
    aiManualOverride: { type: Boolean, default: false },
    aiSource: { type: String, default: '' },
    isDuplicate: { type: Boolean, default: false },
    optedOut: { type: Boolean, default: false },
    lastEmailedAt: { type: Date, default: null },
    responseStatus: {
      type: String,
      enum: ['none', 'replied', 'interested', 'not_interested'],
      default: 'none',
    },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

const emailValidationSchema = new mongoose.Schema(
  {
    buyerId: { type: String, index: true },
    email: { type: String, required: true },
    normalizedEmail: { type: String, required: true, index: true },
    syntaxValid: { type: Boolean, required: true },
    domainValid: { type: Boolean, required: true },
    domain: { type: String, default: '' },
    mxFound: { type: Boolean, default: null },
    mxRecords: { type: [String], default: [] },
    isDisposable: { type: Boolean, default: false },
    isRoleBased: { type: Boolean, default: false },
    isDuplicate: { type: Boolean, default: false },
    isSuppressed: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['valid_format_mx', 'invalid', 'unknown'],
      required: true,
    },
    mailboxVerificationNote: {
      type: String,
      default:
        'Syntax and MX checks verify format and mail routing only. They do not confirm mailbox existence.',
    },
    checkedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const aiClassificationSchema = new mongoose.Schema(
  {
    buyerId: { type: String, required: true, index: true },
    email: { type: String, default: '' },
    category: { type: String, required: true },
    suggestedCategories: { type: [String], default: [] },
    productRelevance: { type: String, default: 'Medium' },
    relevanceScore: { type: Number, default: 0 },
    confidenceScore: { type: Number, default: 0 },
    reasoning: { type: String, default: '' },
    modelUsed: { type: String, default: 'demo-heuristic' },
    isManualOverride: { type: Boolean, default: false },
    classifiedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const productPdfSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    companyInfo: { type: String, default: '' },
    productHighlights: { type: String, default: '' },
    originalFilename: { type: String, required: true },
    storedFilename: { type: String, required: true },
    mimeType: { type: String, default: 'application/pdf' },
    sizeBytes: { type: Number, required: true },
    pageCount: { type: Number, default: 1 },
    isDefault: { type: Boolean, default: false },
    uploadedBy: { type: String, default: 'exporter' },
  },
  { timestamps: true }
);

const campaignSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    bodyTemplate: { type: String, required: true },
    productName: { type: String, default: '' },
    businessIntro: { type: String, default: '' },
    pdfId: { type: String, default: null },
    pdfName: { type: String, default: '' },
    recipientIds: { type: [String], default: [] },
    sendMode: { type: String, enum: ['gmail_api', 'demo_simulated'], default: 'demo_simulated' },
    status: {
      type: String,
      enum: ['draft', 'sending', 'completed', 'partial', 'cancelled'],
      default: 'draft',
    },
    sentCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    skippedDuplicateCount: { type: Number, default: 0 },
    skippedSuppressedCount: { type: Number, default: 0 },
    responseCount: { type: Number, default: 0 },
    confirmedByUser: { type: Boolean, default: false },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const emailHistorySchema = new mongoose.Schema(
  {
    campaignId: { type: String, index: true },
    campaignName: { type: String, default: '' },
    buyerId: { type: String, index: true },
    buyerName: { type: String, default: '' },
    companyName: { type: String, default: '' },
    email: { type: String, required: true },
    normalizedEmail: { type: String, required: true, index: true },
    subject: { type: String, default: '' },
    renderedBody: { type: String, default: '' },
    attachmentName: { type: String, default: '' },
    status: {
      type: String,
      enum: [
        'sent',
        'demo_simulated',
        'failed',
        'skipped_duplicate',
        'skipped_suppressed',
        'replied',
      ],
      required: true,
    },
    providerMessageId: { type: String, default: '' },
    errorMessage: { type: String, default: '' },
    sentAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const suppressionSchema = new mongoose.Schema(
  {
    email: { type: String, required: true },
    normalizedEmail: { type: String, required: true, unique: true, index: true },
    reason: { type: String, default: 'Manual suppression' },
    source: { type: String, default: 'User' },
  },
  { timestamps: true }
);

const duplicateLogSchema = new mongoose.Schema(
  {
    normalizedEmail: { type: String, required: true, index: true },
    email: { type: String, required: true },
    buyerName: { type: String, default: '' },
    companyName: { type: String, default: '' },
    source: { type: String, default: 'Import' },
    reason: { type: String, default: 'Email already exists in database' },
    status: { type: String, enum: ['pending_review', 'resolved', 'ignored'], default: 'pending_review' },
  },
  { timestamps: true }
);

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

module.exports = {
  User: mongoose.models.User || mongoose.model('User', userSchema),
  Company: mongoose.models.Company || mongoose.model('Company', companySchema),
  Buyer: mongoose.models.Buyer || mongoose.model('Buyer', buyerSchema),
  EmailValidation:
    mongoose.models.EmailValidation || mongoose.model('EmailValidation', emailValidationSchema),
  AiClassification:
    mongoose.models.AiClassification || mongoose.model('AiClassification', aiClassificationSchema),
  ProductPdf: mongoose.models.ProductPdf || mongoose.model('ProductPdf', productPdfSchema),
  Campaign: mongoose.models.Campaign || mongoose.model('Campaign', campaignSchema),
  EmailHistory: mongoose.models.EmailHistory || mongoose.model('EmailHistory', emailHistorySchema),
  Suppression: mongoose.models.Suppression || mongoose.model('Suppression', suppressionSchema),
  DuplicateLog: mongoose.models.DuplicateLog || mongoose.model('DuplicateLog', duplicateLogSchema),
  Setting: mongoose.models.Setting || mongoose.model('Setting', settingSchema),
};
