const axios = require('axios');
const { repos } = require('./dataService');
const { normalizeEmail } = require('../utils/normalize');

const DEMO_DISCOVERY_CATALOG = [
  {
    buyerName: 'Marcus Weber',
    companyName: 'Alpine Wellness Imports GmbH',
    email: 'procurement@alpinewellness-demo.de',
    phone: '+49 89 5550142',
    website: 'https://alpinewellness-demo.de',
    country: 'Germany',
    city: 'Munich',
    businessCategory: 'Importers',
    productInterest: 'Ayurvedic Supplements, Essential Oils, Herbal Teas',
    companyDescription:
      'Specialized German importer supplying organic wellness boutiques, pharmacies, and health food chains across Bavaria and Austria.',
    dataSource: 'Demo Directory',
  },
  {
    buyerName: 'Elena Rossi',
    companyName: 'Botanica Milano Distribuzione',
    email: 'buyers@botanicamilano-demo.it',
    phone: '+39 02 5550188',
    website: 'https://botanicamilano-demo.it',
    country: 'Italy',
    city: 'Milan',
    businessCategory: 'Distributors',
    productInterest: 'Botanical Skincare, Essential Oils, Natural Incense',
    companyDescription:
      'Regional distributor serving 180+ wellness stores, luxury spas, and specialty showrooms throughout Northern Italy.',
    dataSource: 'Business Directory (Demo)',
  },
  {
    buyerName: 'Kenji Takahashi',
    companyName: 'Pacific Horizon Trading Co.',
    email: 'import@pacifichorizon-demo.jp',
    phone: '+81 3 5550199',
    website: 'https://pacifichorizon-demo.jp',
    country: 'Japan',
    city: 'Tokyo',
    businessCategory: 'Wholesalers',
    productInterest: 'Organic Spices, Herbal Teas, Specialty Textiles',
    companyDescription:
      'B2B wholesale importer focusing on clean-label food ingredients and premium natural lifestyle products from South Asia.',
    dataSource: 'Authorized API (Demo)',
  },
  {
    buyerName: 'Sarah Jenkins',
    companyName: 'Harborview Retail Showrooms',
    email: 's.jenkins@harborviewshowrooms-demo.co.uk',
    phone: '+44 20 79460312',
    website: 'https://harborviewshowrooms-demo.co.uk',
    country: 'United Kingdom',
    city: 'London',
    businessCategory: 'Showrooms',
    productInterest: 'Handcrafted Home Decor, Aromatherapy, Wellness Gifts',
    companyDescription:
      'Multi-location London showroom and retail buyer curating sustainable home and wellness merchandise for boutique stores.',
    dataSource: 'Company Website (Demo)',
  },
  {
    buyerName: 'Omar Al-Mansoor',
    companyName: 'Crescent Gulf Trading LLC',
    email: 'sourcing@crescentgulf-demo.ae',
    phone: '+971 4 5550241',
    website: 'https://crescentgulf-demo.ae',
    country: 'UAE',
    city: 'Dubai',
    businessCategory: 'Importers',
    productInterest: 'Organic Spices, Premium Coffee, Herbal Wellness',
    companyDescription:
      'Dubai-based import-export house distributing specialty consumer goods to hypermarkets and hospitality groups in the GCC.',
    dataSource: 'Google Search (Demo)',
  },
  {
    buyerName: 'Claire Dubois',
    companyName: 'Lumiere Sante France',
    email: 'achats@lumieresante-demo.fr',
    phone: '+33 1 5550164',
    website: 'https://lumieresante-demo.fr',
    country: 'France',
    city: 'Paris',
    businessCategory: 'Wellness stores',
    productInterest: 'Organic Skincare, Essential Oils, Eco Packaging',
    companyDescription:
      'Chain of 24 organic wellness and apothecary stores in Paris and Lyon looking for direct manufacturer partnerships.',
    dataSource: 'LinkedIn (Demo)',
  },
  {
    buyerName: 'David Miller',
    companyName: 'Midwest Natural Foods Group',
    email: 'purchasing@midwestnatural-demo.com',
    phone: '+1 312 5550175',
    website: 'https://midwestnatural-demo.com',
    country: 'United States',
    city: 'Chicago',
    businessCategory: 'Wholesalers',
    productInterest: 'Organic Spices, Superfoods, Herbal Teas',
    companyDescription:
      'Wholesale food and wellness distributor supplying independent grocers and e-commerce retailers across the US Midwest.',
    dataSource: 'Business Directory (Demo)',
  },
  {
    buyerName: 'Anouk Van Dijk',
    companyName: 'Rotterdam Port Trade Hub',
    email: 'info@rotterdamporttrade-demo.nl',
    phone: '+31 10 5550137',
    website: 'https://rotterdamporttrade-demo.nl',
    country: 'Netherlands',
    city: 'Rotterdam',
    businessCategory: 'Exporters',
    productInterest: 'Organic Ingredients, Essential Oils, Textiles',
    companyDescription:
      'Import and re-export organization linking Asian producers with European retailers and private-label brands.',
    dataSource: 'Business Organizations (Demo)',
  },
  {
    buyerName: 'Priya Nair',
    companyName: 'Southern Cross Organics Pty Ltd',
    email: 'orders@southerncrossorganics-demo.com.au',
    phone: '+61 2 5550123',
    website: 'https://southerncrossorganics-demo.com.au',
    country: 'Australia',
    city: 'Sydney',
    businessCategory: 'Retailers',
    productInterest: 'Ayurvedic Skincare, Herbal Teas, Yoga Accessories',
    companyDescription:
      'Direct-to-consumer and brick-and-mortar retail group specializing in ethically sourced wellness and mindfulness goods.',
    dataSource: 'Facebook (Demo)',
  },
  {
    buyerName: 'Henrik Lindqvist',
    companyName: 'Nordic Chamber Trade Alliance',
    email: 'partners@nordicchamber-demo.se',
    phone: '+46 8 5550151',
    website: 'https://nordicchamber-demo.se',
    country: 'Sweden',
    city: 'Stockholm',
    businessCategory: 'Business organizations',
    productInterest: 'Sustainable Goods, Organic Wellness, Textiles',
    companyDescription:
      'Member-driven trade organization facilitating introductions between certified international suppliers and Nordic buyers.',
    dataSource: 'Business Organizations (Demo)',
  },
];

function isSearchApiConfigured() {
  return Boolean(process.env.GOOGLE_CSE_API_KEY && process.env.GOOGLE_CSE_CX);
}

async function searchBuyers({ country, city, product, category, companyName, source }) {
  const filters = {
    country: (country || '').trim(),
    city: (city || '').trim(),
    product: (product || '').trim(),
    category: (category || '').trim(),
    companyName: (companyName || '').trim(),
    source: (source || '').trim(),
  };

  let results = [];
  let mode = 'demo';
  let note =
    'Running in Demo Discovery Mode using a curated sample directory. Configure GOOGLE_CSE_API_KEY and GOOGLE_CSE_CX in backend/.env to enable live authorized Google Custom Search API results.';

  if (isSearchApiConfigured()) {
    try {
      const qParts = [
        filters.companyName,
        filters.product,
        filters.category,
        filters.city,
        filters.country,
        filters.source ? `site:${filters.source}` : '',
        'importer OR distributor OR buyer contact',
      ].filter(Boolean);
      const query = qParts.join(' ');
      const resp = await axios.get('https://www.googleapis.com/customsearch/v1', {
        params: {
          key: process.env.GOOGLE_CSE_API_KEY,
          cx: process.env.GOOGLE_CSE_CX,
          q: query,
          num: 10,
        },
        timeout: 10000,
      });

      const items = resp.data?.items || [];
      mode = 'live_api';
      note = `Live authorized search results returned via Google Custom Search JSON API (${items.length} results). Review records before importing; no unauthorized scraping was performed.`;
      results = items.map((item, idx) => ({
        tempId: `cse-${idx}-${Date.now()}`,
        buyerName: 'Contact to confirm',
        companyName: item.title || item.displayLink || 'Discovered Organization',
        email: '',
        phone: '',
        website: item.link || '',
        country: filters.country || 'International',
        city: filters.city || '',
        businessCategory: filters.category || 'Importers',
        productInterest: filters.product || '',
        companyDescription: item.snippet || '',
        dataSource: 'Google Search',
        requiresManualContact: true,
      }));
    } catch (err) {
      note = `Authorized Google Custom Search API request failed (${err.message}). Showing Demo Discovery Mode catalog instead.`;
      mode = 'demo';
    }
  }

  if (mode === 'demo') {
    const filtered = DEMO_DISCOVERY_CATALOG.filter((item) => {
      if (
        filters.country &&
        !item.country.toLowerCase().includes(filters.country.toLowerCase())
      ) {
        return false;
      }
      if (filters.city && !item.city.toLowerCase().includes(filters.city.toLowerCase())) {
        return false;
      }
      if (
        filters.category &&
        filters.category !== 'All' &&
        !item.businessCategory.toLowerCase().includes(filters.category.toLowerCase())
      ) {
        return false;
      }
      if (
        filters.product &&
        !item.productInterest.toLowerCase().includes(filters.product.toLowerCase()) &&
        !item.companyDescription.toLowerCase().includes(filters.product.toLowerCase())
      ) {
        return false;
      }
      if (
        filters.companyName &&
        !item.companyName.toLowerCase().includes(filters.companyName.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

    results = filtered.map((item, idx) => ({
      ...item,
      tempId: `demo-${idx}-${item.email}`,
    }));
  }

  // Flag records already present in buyer DB
  const existingBuyers = await repos.buyers.find({});
  const existingSet = new Set(existingBuyers.map((b) => normalizeEmail(b.normalizedEmail || b.email)));

  results = results.map((r) => ({
    ...r,
    alreadyInDatabase: r.email ? existingSet.has(normalizeEmail(r.email)) : false,
  }));

  return {
    mode,
    note,
    total: results.length,
    filters,
    results,
    sourcesAvailable: [
      'Google Search',
      'Facebook',
      'LinkedIn',
      'Business directories',
      'Company websites',
      'Authorized business-data APIs',
    ],
  };
}

module.exports = { searchBuyers, isSearchApiConfigured };
