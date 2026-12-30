const express = require('express');
const { authenticate } = require('../middleware/auth');
const { uploadPdf, uploadImportFile } = require('../middleware/upload');

const authCtrl = require('../controllers/authController');
const buyerCtrl = require('../controllers/buyerController');
const discoveryCtrl = require('../controllers/discoveryController');
const extractionCtrl = require('../controllers/extractionController');
const validationCtrl = require('../controllers/validationController');
const classCtrl = require('../controllers/classificationController');
const gmailCtrl = require('../controllers/gmailController');
const campaignCtrl = require('../controllers/campaignController');
const pdfCtrl = require('../controllers/pdfController');
const histDupCtrl = require('../controllers/historyDuplicateController');
const analyticsCtrl = require('../controllers/analyticsSettingsController');
const { getDbState } = require('../config/db');
const { isGeminiConfigured } = require('../services/geminiService');
const { isGmailOAuthConfigured } = require('../services/gmailService');
const { isSearchApiConfigured } = require('../services/discoveryService');

const router = express.Router();

// Health / mode check (public)
router.get('/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: getDbState(),
      integrations: {
        geminiConfigured: isGeminiConfigured(),
        gmailOAuthConfigured: isGmailOAuthConfigured(),
        searchApiConfigured: isSearchApiConfigured(),
      },
    },
  });
});

// Public Auth endpoints
router.post('/auth/register', authCtrl.register);
router.post('/auth/login', authCtrl.login);

// Public OAuth callback & unsubscribe link
router.get('/gmail/callback', gmailCtrl.callback);
router.get('/campaigns/unsubscribe', campaignCtrl.unsubscribe);

// Protected routes below
router.use(authenticate);

router.get('/auth/me', authCtrl.me);

// Module 1: Buyer Discovery
router.get('/discovery/search', discoveryCtrl.discover);
router.post('/discovery/search', discoveryCtrl.discover);
router.post('/discovery/save', discoveryCtrl.saveDiscoveredBuyers);

// Module 2: Data Extraction
router.post('/extraction/upload', uploadImportFile.single('file'), extractionCtrl.uploadAndExtract);
router.post('/extraction/commit', extractionCtrl.commitExtractedRecords);
router.get('/extraction/template', extractionCtrl.exportTemplate);

// Module 3: Email Validation
router.get('/validation', validationCtrl.getValidationOverview);
router.post('/validation/single', validationCtrl.runSingleValidation);
router.post('/validation/batch', validationCtrl.runBatchValidation);

// Module 4: Gemini AI Classification
router.get('/classification', classCtrl.getClassifications);
router.post('/classification/single', classCtrl.runSingleClassification);
router.post('/classification/batch', classCtrl.runBatchClassification);
router.put('/classification/override', classCtrl.manualOverride);

// Module 5: Gmail OAuth & Campaigns
router.get('/gmail/status', gmailCtrl.status);
router.get('/gmail/connect-url', gmailCtrl.connectUrl);
router.post('/gmail/disconnect', gmailCtrl.disconnect);

router.get('/campaigns', campaignCtrl.listCampaigns);
router.post('/campaigns', campaignCtrl.createCampaign);
router.post('/campaigns/:id/send', campaignCtrl.sendCampaign);
router.delete('/campaigns/:id', campaignCtrl.deleteCampaign);

// Module 6: Product Presentation PDF
router.get('/pdfs', pdfCtrl.getPdfs);
router.post('/pdfs', uploadPdf.single('file'), pdfCtrl.uploadPdf);
router.put('/pdfs/:id', uploadPdf.single('file'), pdfCtrl.replacePdf);
router.put('/pdfs/:id/default', pdfCtrl.markDefault);
router.delete('/pdfs/:id', pdfCtrl.deletePdf);
router.get('/pdfs/:id/file', pdfCtrl.streamPdf);

// Module 7: Buyer Database
router.get('/buyers/export', buyerCtrl.exportBuyers);
router.get('/buyers', buyerCtrl.listBuyers);
router.get('/buyers/:id', buyerCtrl.getBuyer);
router.post('/buyers', buyerCtrl.createBuyer);
router.put('/buyers/:id', buyerCtrl.updateBuyer);
router.delete('/buyers/:id', buyerCtrl.deleteBuyer);

// Module 7 & 8: Email History, Duplicates & Suppression List
router.get('/history/export', histDupCtrl.exportHistory);
router.get('/history', histDupCtrl.getHistory);
router.put('/history/:id/replied', histDupCtrl.markHistoryReplied);

router.get('/duplicates', histDupCtrl.duplicatesOverview);
router.get('/duplicates/check', histDupCtrl.checkDuplicateEmail);
router.post('/duplicates/check', histDupCtrl.checkDuplicateEmail);
router.put('/duplicates/:id', histDupCtrl.updateDuplicateLogStatus);

router.post('/suppressions', histDupCtrl.addSuppression);
router.delete('/suppressions/:id', histDupCtrl.removeSuppression);

// Module 9: Analytics & Settings
router.get('/analytics/dashboard', analyticsCtrl.getAnalyticsDashboard);
router.get('/settings', analyticsCtrl.getSettings);
router.put('/settings', analyticsCtrl.updateSettings);

module.exports = router;
