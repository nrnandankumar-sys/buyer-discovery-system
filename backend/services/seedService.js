const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { repos } = require('./dataService');
const { PDF_DIR } = require('../middleware/upload');
const { normalizeEmail, buildSamplePdfBuffer } = require('../utils/normalize');
const { MAILBOX_DISCLAIMER } = require('./validationService');

const SEED_BUYERS = [
  {
    buyerName: 'Hannah Schmidt',
    companyName: 'NaturKraft Imports GmbH',
    email: 'h.schmidt@naturkraft-demo.de',
    phone: '+49 40 5550112',
    website: 'https://naturkraft-demo.de',
    country: 'Germany',
    city: 'Hamburg',
    businessCategory: 'Importers',
    productInterest: 'Organic Spices, Herbal Teas, Essential Oils',
    companyDescription: 'Established importer distributing certified organic botanical ingredients to German wholesalers and health stores.',
    dataSource: 'Google Search',
    validationStatus: 'unknown',
    validationNote: 'Sample seed record (demo domain). ' + MAILBOX_DISCLAIMER,
    aiCategory: 'Importers',
    aiConfidence: 91,
    aiRelevance: 'High',
    responseStatus: 'replied',
  },
  {
    buyerName: 'Liam O’Connor',
    companyName: 'Emerald Isles Wellness Ltd',
    email: 'buying@emeraldisles-demo.co.uk',
    phone: '+44 20 79460821',
    website: 'https://emeraldisles-demo.co.uk',
    country: 'United Kingdom',
    city: 'Bristol',
    businessCategory: 'Distributors',
    productInterest: 'Ayurvedic Skincare, Aromatherapy, Herbal Teas',
    companyDescription: 'UK nationwide distributor supplying 220+ independent wellness stores, yoga studios, and specialty retailers.',
    dataSource: 'Business directories',
    validationStatus: 'unknown',
    validationNote: 'Sample seed record (demo domain). ' + MAILBOX_DISCLAIMER,
    aiCategory: 'Distributors',
    aiConfidence: 89,
    aiRelevance: 'High',
    responseStatus: 'interested',
  },
  {
    buyerName: 'Sophia Martinez',
    companyName: 'Verbena Retail Group',
    email: 'sophia@verbenaretail-demo.com',
    phone: '+1 512 5550148',
    website: 'https://verbenaretail-demo.com',
    country: 'United States',
    city: 'Austin',
    businessCategory: 'Retailers',
    productInterest: 'Botanical Skincare, Essential Oils, Eco Candles',
    companyDescription: 'Multi-store lifestyle and wellness retailer focusing on sustainable global artisanal brands.',
    dataSource: 'LinkedIn',
    validationStatus: 'unknown',
    validationNote: 'Sample seed record (demo domain). ' + MAILBOX_DISCLAIMER,
    aiCategory: 'Retailers',
    aiConfidence: 85,
    aiRelevance: 'High',
    responseStatus: 'none',
  },
  {
    buyerName: 'Aarav Patel',
    companyName: 'Emirates Spice & Herbs LLC',
    email: 'procurement@emiratesspice-demo.ae',
    phone: '+971 4 5550190',
    website: 'https://emiratesspice-demo.ae',
    country: 'UAE',
    city: 'Dubai',
    businessCategory: 'Wholesalers',
    productInterest: 'Organic Spices, Turmeric, Herbal Infusions',
    companyDescription: 'High-volume B2B wholesaler serving hotels, specialty grocers, and regional re-exporters across MENA.',
    dataSource: 'Authorized business-data APIs',
    validationStatus: 'unknown',
    validationNote: 'Sample seed record (demo domain). ' + MAILBOX_DISCLAIMER,
    aiCategory: 'Wholesalers',
    aiConfidence: 92,
    aiRelevance: 'High',
    responseStatus: 'replied',
  },
  {
    buyerName: 'Mei Lin Tan',
    companyName: 'Lotus Path Distributors Pte Ltd',
    email: 'meilin@lotuspath-demo.com',
    phone: '+65 65550162',
    website: 'https://lotuspath-demo.com',
    country: 'Singapore',
    city: 'Singapore',
    businessCategory: 'Distributors',
    productInterest: 'Essential Oils, Spa Supplies, Herbal Supplements',
    companyDescription: 'Southeast Asian distribution partner for luxury spa resorts and modern wellness retail chains.',
    dataSource: 'Company websites',
    validationStatus: 'unknown',
    validationNote: 'Sample seed record (demo domain). ' + MAILBOX_DISCLAIMER,
    aiCategory: 'Distributors',
    aiConfidence: 88,
    aiRelevance: 'High',
    responseStatus: 'none',
  },
  {
    buyerName: 'Lucas Moreau',
    companyName: 'Atelier Nature Showroom',
    email: 'contact@ateliernature-demo.fr',
    phone: '+33 4 5550143',
    website: 'https://ateliernature-demo.fr',
    country: 'France',
    city: 'Lyon',
    businessCategory: 'Showrooms',
    productInterest: 'Natural Home Decor, Textiles, Aromatherapy',
    companyDescription: 'Trade showroom representing international eco-conscious craft and wellness manufacturers in France.',
    dataSource: 'Facebook',
    validationStatus: 'unknown',
    validationNote: 'Sample seed record (demo domain). ' + MAILBOX_DISCLAIMER,
    aiCategory: 'Retailers',
    aiConfidence: 78,
    aiRelevance: 'Medium',
    responseStatus: 'none',
  },
  {
    buyerName: 'Invalid Lead Example',
    companyName: 'Broken Contact Corp',
    email: 'bad-email-format@@invalid',
    phone: '+1 212 5550000',
    website: '',
    country: 'United States',
    city: 'New York',
    businessCategory: 'Importers',
    productInterest: 'Spices',
    companyDescription: 'Sample invalid email record included to demonstrate email validation detection.',
    dataSource: 'CSV Import',
    validationStatus: 'invalid',
    validationNote: 'Invalid email syntax detected.',
    aiCategory: 'Unclassified',
    aiConfidence: 0,
    aiRelevance: '',
    responseStatus: 'none',
  },
  {
    buyerName: 'Chloe Bennett',
    companyName: 'Harbour Wellness Collective',
    email: 'chloe@harbourwellness-demo.com.au',
    phone: '+61 3 5550188',
    website: 'https://harbourwellness-demo.com.au',
    country: 'Australia',
    city: 'Melbourne',
    businessCategory: 'Wellness stores',
    productInterest: 'Herbal Teas, Organic Skincare, Incense',
    companyDescription: 'Boutique wellness store group offering holistic health and natural beauty products across Victoria.',
    dataSource: 'Google Search',
    validationStatus: 'unknown',
    validationNote: 'Sample seed record (demo domain). ' + MAILBOX_DISCLAIMER,
    aiCategory: 'Retailers',
    aiConfidence: 83,
    aiRelevance: 'High',
    responseStatus: 'none',
  },
  {
    buyerName: 'Yuki Sato',
    companyName: 'Kansai Botanical Imports',
    email: 'orders@kansaibotanical-demo.jp',
    phone: '+81 6 5550171',
    website: 'https://kansaibotanical-demo.jp',
    country: 'Japan',
    city: 'Osaka',
    businessCategory: 'Importers',
    productInterest: 'Organic Teas, Essential Oils, Botanical Extracts',
    companyDescription: 'Direct importer focused on traceable, lab-tested botanical extracts for Japanese cosmetic brands.',
    dataSource: 'LinkedIn',
    validationStatus: 'unknown',
    validationNote: 'Sample seed record (demo domain). ' + MAILBOX_DISCLAIMER,
    aiCategory: 'Importers',
    aiConfidence: 90,
    aiRelevance: 'High',
    responseStatus: 'interested',
  },
  {
    buyerName: 'Disposable Test',
    companyName: 'Temp Mail Sample',
    email: 'testuser@mailinator.com',
    phone: '',
    website: '',
    country: 'Canada',
    city: 'Toronto',
    businessCategory: 'Individual buyers',
    productInterest: 'Sample Inquiry',
    companyDescription: 'Disposable email example flagged during validation.',
    dataSource: 'CSV Import',
    validationStatus: 'invalid',
    validationNote: 'Disposable/temporary email domain detected.',
    aiCategory: 'Individual buyers',
    aiConfidence: 64,
    aiRelevance: 'Low',
    responseStatus: 'none',
  },
  {
    buyerName: 'Marco Bellini',
    companyName: 'Bellini Trade Alliance',
    email: 'trade@bellinialliance-demo.it',
    phone: '+39 06 5550129',
    website: 'https://bellinialliance-demo.it',
    country: 'Italy',
    city: 'Rome',
    businessCategory: 'Business organizations',
    productInterest: 'Export Partnerships, Wellness Goods, Spices',
    companyDescription: 'Regional trade organization facilitating B2B buyer-seller meets between Italy and South Asia.',
    dataSource: 'Business directories',
    validationStatus: 'unknown',
    validationNote: 'Sample seed record (demo domain). ' + MAILBOX_DISCLAIMER,
    aiCategory: 'Other',
    aiConfidence: 76,
    aiRelevance: 'Medium',
    responseStatus: 'none',
  },
  {
    buyerName: 'Nadia Al-Khatib',
    companyName: 'Cedar Global Wholesale',
    email: 'nadia@cedarglobal-demo.nl',
    phone: '+31 20 5550184',
    website: 'https://cedarglobal-demo.nl',
    country: 'Netherlands',
    city: 'Amsterdam',
    businessCategory: 'Wholesalers',
    productInterest: 'Organic Spices, Eco Packaging, Herbal Teas',
    companyDescription: 'European wholesale hub supplying organic supermarkets and private-label wellness brands.',
    dataSource: 'Authorized business-data APIs',
    validationStatus: 'unknown',
    validationNote: 'Sample seed record (demo domain). ' + MAILBOX_DISCLAIMER,
    aiCategory: 'Wholesalers',
    aiConfidence: 87,
    aiRelevance: 'High',
    responseStatus: 'none',
  },
];

async function seedInitialData() {
  // 1. Seed demo admin user
  const userCount = await repos.users.count();
  if (userCount === 0) {
    const email = (process.env.DEMO_ADMIN_EMAIL || 'exporter@tradepulse.demo').toLowerCase();
    const password = process.env.DEMO_ADMIN_PASSWORD || 'DemoUser@123';
    const passwordHash = await bcrypt.hash(password, 10);
    await repos.users.create({
      name: 'Arjun Mehta (Exporter)',
      email,
      passwordHash,
      role: 'admin',
      companyName: process.env.COMPANY_NAME || 'TradePulse Global Exports',
    });
    console.log(`[SEED] Created demo account: ${email}`);
  }

  // 2. Seed sample Product Presentation PDF if none exist
  const pdfCount = await repos.pdfs.count();
  let defaultPdf = null;
  if (pdfCount === 0) {
    if (!fs.existsSync(PDF_DIR)) fs.mkdirSync(PDF_DIR, { recursive: true });
    const storedFilename = 'sample-product-presentation-2026.pdf';
    const fullPath = path.join(PDF_DIR, storedFilename);
    const pdfBuf = buildSamplePdfBuffer({
      title: 'TradePulse Global Exports - Product Catalogue 2026',
      subtitle: 'International B2B Product Presentation (Sample PDF)',
      companyName: process.env.COMPANY_NAME || 'TradePulse Global Exports',
      items: [
        '1. Certified Organic Spices & Turmeric (ISO 22000 & USDA Organic)',
        '2. Pure Steam-Distilled Essential Oils & Aromatherapy Blends',
        '3. Single-Origin Herbal Teas & Botanical Infusions',
        '4. Natural Ayurvedic Skincare & Private-Label Formulations',
        '5. Flexible MOQs, Export Documentation & Global Sea/Air Freight',
        '6. Dedicated B2B Account Management & Custom Sample Kits',
      ],
      contactLine: 'Contact: export@tradepulse.demo | Web: https://tradepulse.demo | Bengaluru, India',
    });
    fs.writeFileSync(fullPath, pdfBuf);

    defaultPdf = await repos.pdfs.create({
      title: '2026 Export Product Catalogue',
      description: 'Sample company presentation introducing organic spices, essential oils, herbal teas, and private-label export capabilities.',
      companyInfo: 'TradePulse Global Exports — ISO-certified international manufacturer & exporter.',
      productHighlights: 'Organic Spices, Essential Oils, Herbal Teas, Ayurvedic Skincare, Private Labeling',
      originalFilename: 'TradePulse_Export_Catalogue_2026.pdf',
      storedFilename,
      mimeType: 'application/pdf',
      sizeBytes: pdfBuf.length,
      pageCount: 1,
      isDefault: true,
      uploadedBy: 'exporter@tradepulse.demo',
    });
    console.log('[SEED] Created sample product presentation PDF.');
  } else {
    const pdfs = await repos.pdfs.find({ isDefault: true });
    defaultPdf = pdfs[0] || (await repos.pdfs.find({}))[0] || null;
  }

  // 3. Seed buyers, validations, classifications, duplicates, suppressions, and demo history
  const buyerCount = await repos.buyers.count();
  if (buyerCount === 0) {
    const createdBuyers = [];
    for (const item of SEED_BUYERS) {
      const normalizedEmail = normalizeEmail(item.email);
      const company = await repos.companies.create({
        name: item.companyName,
        normalizedName: item.companyName.toLowerCase(),
        website: item.website,
        country: item.country,
        city: item.city,
        businessCategory: item.businessCategory,
        description: item.companyDescription,
        source: item.dataSource,
      });

      const buyer = await repos.buyers.create({
        ...item,
        companyId: company._id,
        normalizedEmail,
        aiManualOverride: false,
        aiSource: item.aiCategory !== 'Unclassified' ? 'demo-heuristic-seed' : '',
        isDuplicate: false,
        optedOut: false,
        lastEmailedAt: null,
      });
      createdBuyers.push(buyer);

      await repos.validations.create({
        buyerId: String(buyer._id),
        email: buyer.email,
        normalizedEmail,
        syntaxValid: item.validationStatus !== 'invalid' || normalizedEmail.includes('mailinator'),
        domainValid: item.validationStatus !== 'invalid' || normalizedEmail.includes('mailinator'),
        domain: normalizedEmail.split('@')[1] || '',
        mxFound: item.validationStatus === 'invalid' ? false : null,
        mxRecords: [],
        isDisposable: normalizedEmail.includes('mailinator'),
        isRoleBased: /^(info|contact|trade|orders|procurement|buying)@/.test(normalizedEmail),
        isDuplicate: false,
        isSuppressed: false,
        status: item.validationStatus,
        mailboxVerificationNote: item.validationNote,
        checkedAt: new Date().toISOString(),
      });

      if (item.aiCategory !== 'Unclassified') {
        await repos.classifications.create({
          buyerId: String(buyer._id),
          email: buyer.email,
          category: item.aiCategory,
          suggestedCategories: [item.aiCategory, 'Business buyers'],
          productRelevance: item.aiRelevance || 'Medium',
          relevanceScore: item.aiRelevance === 'High' ? 88 : item.aiRelevance === 'Medium' ? 72 : 40,
          confidenceScore: item.aiConfidence,
          reasoning: `Seeded Demo AI classification based on company profile (${item.businessCategory}). Re-run Gemini AI classification once GEMINI_API_KEY is configured.`,
          modelUsed: 'demo-heuristic-seed',
          isManualOverride: false,
          classifiedAt: new Date().toISOString(),
        });
      }
    }

    // Seed sample duplicate review log
    await repos.duplicates.create({
      normalizedEmail: 'h.schmidt@naturkraft-demo.de',
      email: 'h.schmidt@naturkraft-demo.de',
      buyerName: 'Hannah Schmidt',
      companyName: 'NaturKraft Imports GmbH',
      source: 'CSV Import',
      reason: 'Duplicate prevented during sample lead file import',
      status: 'pending_review',
    });
    await repos.duplicates.create({
      normalizedEmail: 'procurement@emiratesspice-demo.ae',
      email: 'procurement@emiratesspice-demo.ae',
      buyerName: 'Aarav Patel',
      companyName: 'Emirates Spice & Herbs LLC',
      source: 'Buyer Discovery',
      reason: 'Email already exists in buyer database',
      status: 'resolved',
    });

    // Seed sample suppression entry
    await repos.suppressions.create({
      email: 'optout@example-suppressed.test',
      normalizedEmail: 'optout@example-suppressed.test',
      reason: 'Recipient requested opt-out from marketing emails',
      source: 'Opt-out link',
    });

    // Seed one completed Demo Campaign + honest history records
    const selectedForCampaign = createdBuyers.slice(0, 5);
    const camp = await repos.campaigns.create({
      name: 'Q4 Wellness & Spice Importers Outreach (Demo)',
      subject: 'Organic Export Catalogue 2026 — Partnership Opportunity for {{companyName}}',
      bodyTemplate:
        'Hello {{buyerName}},\n\n{{businessIntro}}\n\nWe noticed {{companyName}} focuses on {{productName}} in {{country}}. Please find our 2026 Product Presentation attached.\n\nKind regards,\nTradePulse Global Exports',
      productName: 'Organic Spices & Essential Oils',
      businessIntro:
        process.env.DEFAULT_BUSINESS_INTRO ||
        'We are a certified manufacturer and exporter supplying international importers, wholesalers, and distributors.',
      pdfId: defaultPdf ? String(defaultPdf._id) : null,
      pdfName: defaultPdf?.originalFilename || '',
      recipientIds: selectedForCampaign.map((b) => String(b._id)),
      sendMode: 'demo_simulated',
      status: 'completed',
      sentCount: 5,
      failedCount: 0,
      skippedDuplicateCount: 0,
      skippedSuppressedCount: 0,
      responseCount: 2,
      confirmedByUser: true,
      sentAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    });

    for (let i = 0; i < selectedForCampaign.length; i++) {
      const b = selectedForCampaign[i];
      const sentDate = new Date(Date.now() - (5 - i) * 3600000 * 12).toISOString();
      await repos.history.create({
        campaignId: String(camp._id),
        campaignName: camp.name,
        buyerId: String(b._id),
        buyerName: b.buyerName,
        companyName: b.companyName,
        email: b.email,
        normalizedEmail: b.normalizedEmail,
        subject: `Organic Export Catalogue 2026 — Partnership Opportunity for ${b.companyName}`,
        renderedBody: `Demo simulation email for ${b.buyerName} (${b.companyName}). No real email was transmitted.`,
        attachmentName: defaultPdf?.originalFilename || '',
        status: b.responseStatus === 'replied' || b.responseStatus === 'interested' ? 'replied' : 'demo_simulated',
        providerMessageId: `demo-seed-${i + 1}`,
        errorMessage: '',
        sentAt: sentDate,
      });
      await repos.buyers.updateById(b._id, { lastEmailedAt: sentDate });
    }

    console.log(`[SEED] Seeded ${createdBuyers.length} sample buyers, 1 demo campaign, duplicates & suppression entries.`);
  }

  // 4. Default sender profile settings
  const profileSetting = await repos.settings.findOne({ key: 'company_profile' });
  if (!profileSetting) {
    await repos.settings.create({
      key: 'company_profile',
      value: {
        companyName: process.env.COMPANY_NAME || 'TradePulse Global Exports',
        companyAddress: process.env.COMPANY_ADDRESS || '123 Export Park, Bengaluru, India',
        defaultBusinessIntro:
          process.env.DEFAULT_BUSINESS_INTRO ||
          'We are a certified manufacturer and exporter delivering high-quality wellness, home, and specialty products to international importers, wholesalers, and distributors worldwide.',
        contactEmail: 'export@tradepulse.demo',
        website: 'https://tradepulse.demo',
        maxBatchSize: Number(process.env.MAX_BATCH_SEND_SIZE || 25),
      },
    });
  }
}

module.exports = { seedInitialData };
