const {
  getConnectionStatus,
  getAuthUrl,
  handleOAuthCallback,
  clearTokens,
} = require('../services/gmailService');

async function status(req, res, next) {
  try {
    const data = await getConnectionStatus();
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function connectUrl(req, res, next) {
  try {
    const url = getAuthUrl();
    return res.json({ success: true, data: { url } });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
}

async function callback(req, res) {
  const clientUrl = String(process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
  try {
    const { code, error } = req.query;
    if (error) {
      return res.redirect(`${clientUrl}/campaigns?gmail=error&reason=${encodeURIComponent(error)}`);
    }
    if (!code) {
      return res.redirect(`${clientUrl}/campaigns?gmail=error&reason=missing_code`);
    }
    const { email } = await handleOAuthCallback(String(code));
    return res.redirect(`${clientUrl}/campaigns?gmail=connected&email=${encodeURIComponent(email)}`);
  } catch (err) {
    return res.redirect(`${clientUrl}/campaigns?gmail=error&reason=${encodeURIComponent(err.message)}`);
  }
}

async function disconnect(req, res, next) {
  try {
    await clearTokens();
    return res.json({ success: true, message: 'Gmail account disconnected.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = { status, connectUrl, callback, disconnect };
