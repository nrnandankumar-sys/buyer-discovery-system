const axios = require('axios');
const { repos } = require('./dataService');

const ALLOWED_CATEGORIES = [
  'Business buyers',
  'Individual buyers',
  'Importers',
  'Wholesalers',
  'Retailers',
  'Distributors',
  'Other',
];

function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

function heuristicClassify(buyer) {
  const text = `${buyer.companyName || ''} ${buyer.businessCategory || ''} ${buyer.companyDescription || ''} ${buyer.productInterest || ''}`.toLowerCase();

  let category = 'Business buyers';
  let confidence = 68;
  const suggested = new Set(['Business buyers']);

  if (/import|sourcing|procurement|customs|overseas/.test(text)) {
    category = 'Importers';
    confidence = 86;
    suggested.add('Importers');
    suggested.add('Distributors');
  } else if (/wholesal|bulk|b2b|cash.?and.?carry/.test(text)) {
    category = 'Wholesalers';
    confidence = 84;
    suggested.add('Wholesalers');
    suggested.add('Importers');
  } else if (/distribut|supply chain|channel partner|regional/.test(text)) {
    category = 'Distributors';
    confidence = 85;
    suggested.add('Distributors');
    suggested.add('Wholesalers');
  } else if (/retail|showroom|boutique|store|pharmacy|spa|chain/.test(text)) {
    category = 'Retailers';
    confidence = 81;
    suggested.add('Retailers');
  } else if (/gmail\.com|yahoo\.com|hotmail\.com|personal/.test((buyer.email || '').toLowerCase()) && !/llc|gmbh|ltd|inc|co\.|corp|trading/.test(text)) {
    category = 'Individual buyers';
    confidence = 62;
    suggested.clear();
    suggested.add('Individual buyers');
  } else if (/chamber|alliance|association|organization|federation/.test(text)) {
    category = 'Other';
    confidence = 75;
    suggested.add('Other');
  }

  let relevanceScore = 55;
  if (/organic|herbal|wellness|ayurved|essential oil|spice|tea|skincare|natural|botanical|eco|home|textile/.test(text)) {
    relevanceScore = 88;
  } else if (/food|health|beauty|gift|lifestyle|decor|hospitality/.test(text)) {
    relevanceScore = 76;
  }

  const productRelevance =
    relevanceScore >= 80 ? 'High' : relevanceScore >= 65 ? 'Medium' : 'Low';

  return {
    category,
    suggestedCategories: Array.from(suggested).slice(0, 3),
    productRelevance,
    relevanceScore,
    confidenceScore: confidence,
    reasoning: `Classified in Demo AI Mode using keyword/profile signals from "${buyer.companyName || 'company'}" (${buyer.businessCategory || 'general'}). Configure GEMINI_API_KEY in backend/.env to run live Google Gemini classification.`,
    modelUsed: 'demo-heuristic-fallback',
  };
}

async function classifyWithGeminiApi(buyer) {
  const apiKey = process.env.GEMINI_API_KEY.trim();
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = `You are a B2B international trade analyst. Classify the following potential buyer contact into strictly one primary category from: ${ALLOWED_CATEGORIES.join(', ')}.

Buyer details:
- Contact Name: ${buyer.buyerName || 'Unknown'}
- Company Name: ${buyer.companyName || 'Unknown'}
- Email Domain: ${(buyer.email || '').split('@')[1] || 'Unknown'}
- Country / City: ${buyer.country || ''} ${buyer.city || ''}
- Listed Category: ${buyer.businessCategory || ''}
- Product Interest: ${buyer.productInterest || ''}
- Company Description: ${buyer.companyDescription || ''}

Return ONLY valid JSON with these exact keys:
{
  "category": "one of the allowed categories",
  "suggestedCategories": ["up to 3 relevant categories"],
  "productRelevance": "High | Medium | Low",
  "relevanceScore": 0-100 integer,
  "confidenceScore": 0-100 integer,
  "reasoning": "concise 1-2 sentence rationale"
}`;

  const resp = await axios.post(
    url,
    {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    },
    { timeout: 15000 }
  );

  const rawText = resp.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = rawText.replace(/```json|```/g, '').trim();
  const parsed = JSON.parse(cleaned);

  const category = ALLOWED_CATEGORIES.includes(parsed.category)
    ? parsed.category
    : 'Business buyers';

  return {
    category,
    suggestedCategories: Array.isArray(parsed.suggestedCategories)
      ? parsed.suggestedCategories.slice(0, 3)
      : [category],
    productRelevance: ['High', 'Medium', 'Low'].includes(parsed.productRelevance)
      ? parsed.productRelevance
      : 'Medium',
    relevanceScore: Math.max(0, Math.min(100, Number(parsed.relevanceScore) || 70)),
    confidenceScore: Math.max(0, Math.min(100, Number(parsed.confidenceScore) || 75)),
    reasoning: String(parsed.reasoning || 'Classified by Google Gemini API.'),
    modelUsed: model,
  };
}

async function classifyBuyer(buyerId) {
  const buyer = await repos.buyers.findById(buyerId);
  if (!buyer) throw new Error('Buyer not found.');

  let result;
  let fallbackUsed = false;

  if (isGeminiConfigured()) {
    try {
      result = await classifyWithGeminiApi(buyer);
    } catch (err) {
      result = heuristicClassify(buyer);
      result.reasoning = `Gemini API request failed (${err.message}); used Demo AI heuristic fallback. ${result.reasoning}`;
      fallbackUsed = true;
    }
  } else {
    result = heuristicClassify(buyer);
    fallbackUsed = true;
  }

  const saved = await repos.classifications.upsertOne(
    { buyerId: String(buyer._id) },
    {
      buyerId: String(buyer._id),
      email: buyer.email,
      ...result,
      isManualOverride: false,
      classifiedAt: new Date().toISOString(),
    }
  );

  await repos.buyers.updateById(buyer._id, {
    aiCategory: result.category,
    aiConfidence: result.confidenceScore,
    aiRelevance: result.productRelevance,
    aiManualOverride: false,
    aiSource: result.modelUsed,
  });

  return { record: saved, mode: fallbackUsed ? 'demo' : 'gemini_live' };
}

async function classifyBatch(buyerIds = null) {
  const all = await repos.buyers.find({});
  const targets =
    Array.isArray(buyerIds) && buyerIds.length > 0
      ? all.filter((b) => buyerIds.includes(String(b._id)))
      : all;

  const outputs = [];
  let liveCount = 0;
  let demoCount = 0;

  for (const b of targets) {
    const out = await classifyBuyer(b._id);
    if (out.mode === 'gemini_live') liveCount++;
    else demoCount++;
    outputs.push(out.record);
  }

  return {
    mode: liveCount > 0 ? 'gemini_live' : 'demo',
    total: outputs.length,
    liveCount,
    demoCount,
    note: isGeminiConfigured()
      ? 'Classified using Google Gemini API (backend-only key).'
      : 'Running in Demo AI Classification Mode (heuristic analysis). Set GEMINI_API_KEY in backend/.env to enable live Google Gemini API classification.',
    results: outputs,
  };
}

async function overrideClassification(buyerId, category, reasoning) {
  const buyer = await repos.buyers.findById(buyerId);
  if (!buyer) throw new Error('Buyer not found.');
  if (!ALLOWED_CATEGORIES.includes(category)) {
    throw new Error(`Invalid category. Allowed: ${ALLOWED_CATEGORIES.join(', ')}`);
  }

  const saved = await repos.classifications.upsertOne(
    { buyerId: String(buyer._id) },
    {
      buyerId: String(buyer._id),
      email: buyer.email,
      category,
      suggestedCategories: [category],
      reasoning: reasoning || 'Manually corrected by user.',
      confidenceScore: 100,
      modelUsed: 'manual-override',
      isManualOverride: true,
      classifiedAt: new Date().toISOString(),
    }
  );

  await repos.buyers.updateById(buyer._id, {
    aiCategory: category,
    aiConfidence: 100,
    aiManualOverride: true,
    aiSource: 'manual-override',
  });

  return saved;
}

module.exports = {
  ALLOWED_CATEGORIES,
  isGeminiConfigured,
  classifyBuyer,
  classifyBatch,
  overrideClassification,
};
