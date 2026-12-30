const assert = require('assert');
const axios = require('axios');

const BASE = process.env.API_BASE || 'http://127.0.0.1:5000/api';

async function run() {
  console.log('Testing API at', BASE);

  // 1. Health
  const health = await axios.get(`${BASE}/health`);
  assert.strictEqual(health.data.success, true, 'Health check failed');
  console.log('✓ Health OK — DB mode:', health.data.data.database.mode);

  // 2. Login demo user
  const login = await axios.post(`${BASE}/auth/login`, {
    email: process.env.DEMO_ADMIN_EMAIL || 'exporter@tradepulse.demo',
    password: process.env.DEMO_ADMIN_PASSWORD || 'DemoUser@123',
  });
  assert.strictEqual(login.data.success, true, 'Login failed');
  const token = login.data.data.token;
  const auth = { headers: { Authorization: `Bearer ${token}` } };
  console.log('✓ Auth Login OK');

  // 3. Discovery
  const disc = await axios.get(`${BASE}/discovery/search?country=Germany`, auth);
  assert.strictEqual(disc.data.success, true);
  assert(disc.data.data.results.length >= 1, 'Expected at least 1 German demo buyer');
  console.log('✓ Discovery OK — mode:', disc.data.data.mode, 'results:', disc.data.data.results.length);

  // 4. Validation (single invalid & demo)
  const valBad = await axios.post(`${BASE}/validation/single`, { email: 'not-an-email' }, auth);
  assert.strictEqual(valBad.data.data.status, 'invalid');
  console.log('✓ Validation invalid syntax detection OK');

  // 5. Buyer CRUD + duplicate prevention
  const testEmail = `smoketest.${Date.now()}@example-buyer.test`;
  const created = await axios.post(
    `${BASE}/buyers`,
    {
      buyerName: 'Smoke Test Buyer',
      companyName: 'Smoke Test Imports',
      email: testEmail,
      country: 'Canada',
      businessCategory: 'Importers',
    },
    auth
  );
  assert.strictEqual(created.status, 201);
  const buyerId = created.data.data._id;

  // Duplicate attempt must return 409
  let dupBlocked = false;
  try {
    await axios.post(
      `${BASE}/buyers`,
      {
        buyerName: 'Dup',
        companyName: 'Dup Co',
        email: testEmail.toUpperCase(),
      },
      auth
    );
  } catch (err) {
    dupBlocked = err.response && err.response.status === 409;
  }
  assert.strictEqual(dupBlocked, true, 'Duplicate normalized email was not blocked');
  console.log('✓ Buyer CRUD & Duplicate Prevention OK');

  // 6. AI classification single + manual override
  const cls = await axios.post(`${BASE}/classification/single`, { buyerId }, auth);
  assert.strictEqual(cls.data.success, true);
  assert(cls.data.data.record.category, 'Expected AI category');

  const ovr = await axios.put(
    `${BASE}/classification/override`,
    { buyerId, category: 'Distributors', reasoning: 'Smoke test manual override' },
    auth
  );
  assert.strictEqual(ovr.data.data.category, 'Distributors');
  console.log('✓ AI Classification & Manual Override OK — mode:', cls.data.data.mode);

  // 7. PDFs
  const pdfs = await axios.get(`${BASE}/pdfs`, auth);
  assert(pdfs.data.data.length >= 1, 'Expected seeded sample PDF');
  console.log('✓ Product PDF Listing OK — count:', pdfs.data.data.length);

  // 8. Campaign creation & confirmation guard
  const camp = await axios.post(
    `${BASE}/campaigns`,
    {
      name: 'Smoke Test Campaign',
      subject: 'Hello {{buyerName}}',
      bodyTemplate: 'Intro for {{companyName}}',
      pdfId: pdfs.data.data[0]._id,
      recipientIds: [buyerId],
    },
    auth
  );
  const campId = camp.data.data._id;

  let confirmBlocked = false;
  try {
    await axios.post(`${BASE}/campaigns/${campId}/send`, { confirmed: false }, auth);
  } catch (err) {
    confirmBlocked = err.response && err.response.status === 400;
  }
  assert.strictEqual(confirmBlocked, true, 'Campaign send without confirmation should be blocked');

  const sendRes = await axios.post(`${BASE}/campaigns/${campId}/send`, { confirmed: true }, auth);
  assert.strictEqual(sendRes.data.success, true);
  assert.strictEqual(sendRes.data.data.summary.sentCount, 1);

  // Re-send without allowResend must skip duplicate
  const resendRes = await axios.post(`${BASE}/campaigns/${campId}/send`, { confirmed: true }, auth);
  assert.strictEqual(resendRes.data.data.summary.skippedDuplicateCount, 1);
  console.log('✓ Campaign Confirmation Guard & Repeat-Send Duplicate Block OK — mode:', sendRes.data.data.mode);

  // 9. Analytics & History
  const analytics = await axios.get(`${BASE}/analytics/dashboard`, auth);
  assert(analytics.data.data.kpis.totalBuyers >= 1);
  const hist = await axios.get(`${BASE}/history`, auth);
  assert(hist.data.data.length >= 1);
  console.log('✓ Analytics & Email History OK');

  // Cleanup test buyer & campaign
  await axios.delete(`${BASE}/campaigns/${campId}`, auth);
  await axios.delete(`${BASE}/buyers/${buyerId}`, auth);
  console.log('✓ All smoke tests passed!');
}

run().catch((err) => {
  console.error('✗ Smoke test failed:', err.response?.data || err.message);
  process.exit(1);
});
