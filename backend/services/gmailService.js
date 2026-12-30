const fs = require('fs');
const { repos } = require('./dataService');

const SETTING_KEY = 'gmail_oauth_tokens';

function getGoogle() {
  return require('googleapis').google;
}

function isGmailOAuthConfigured() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REDIRECT_URI
  );
}

function createOAuthClient() {
  const google = getGoogle();
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

async function getStoredTokens() {
  const doc = await repos.settings.findOne({ key: SETTING_KEY });
  return doc?.value || null;
}

async function saveTokens(value) {
  await repos.settings.upsertOne({ key: SETTING_KEY }, { value });
}

async function clearTokens() {
  await repos.settings.deleteMany({ key: SETTING_KEY });
}

async function getConnectionStatus() {
  const configured = isGmailOAuthConfigured();
  const stored = await getStoredTokens();
  if (configured && stored && stored.tokens && stored.email) {
    return {
      oauthConfigured: true,
      connected: true,
      mode: 'gmail_api',
      email: stored.email,
      connectedAt: stored.connectedAt || null,
      note: 'Connected via Google OAuth 2.0. Tokens are stored securely on the backend only.',
    };
  }
  return {
    oauthConfigured: configured,
    connected: false,
    mode: 'demo_simulated',
    email: null,
    connectedAt: null,
    note: configured
      ? 'Google OAuth credentials are configured. Click "Connect Gmail Account" to authorize.'
      : 'Gmail OAuth credentials are not configured. Campaign sends run in clearly labelled Demo Simulation Mode (no real emails are transmitted). Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI to backend/.env.',
  };
}

function getAuthUrl() {
  if (!isGmailOAuthConfigured()) {
    throw new Error(
      'GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI must be set in backend/.env to connect Gmail.'
    );
  }
  const client = createOAuthClient();
  return client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'https://www.googleapis.com/auth/gmail.send',
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/userinfo.email',
    ],
  });
}

async function handleOAuthCallback(code) {
  const client = createOAuthClient();
  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);

  const google = getGoogle();
  const oauth2 = google.oauth2({ version: 'v2', auth: client });
  const profile = await oauth2.userinfo.get();
  const email = profile.data?.email || 'connected-account';

  await saveTokens({
    email,
    tokens,
    connectedAt: new Date().toISOString(),
  });

  return { email };
}

function encodeBase64Url(bufferOrStr) {
  const buf = Buffer.isBuffer(bufferOrStr) ? bufferOrStr : Buffer.from(bufferOrStr, 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function buildMimeMessage({ from, to, subject, textBody, attachment }) {
  const boundary = `tradepulse_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const lines = [
    from ? `From: ${from}` : null,
    `To: ${to}`,
    `Subject: =?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`,
    'MIME-Version: 1.0',
  ].filter(Boolean);

  if (attachment && attachment.path && fs.existsSync(attachment.path)) {
    const fileBuf = fs.readFileSync(attachment.path);
    const fileB64 = fileBuf.toString('base64').replace(/(.{76})/g, '$1\r\n');
    lines.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
    lines.push('');
    lines.push(`--${boundary}`);
    lines.push('Content-Type: text/plain; charset="UTF-8"');
    lines.push('Content-Transfer-Encoding: 7bit');
    lines.push('');
    lines.push(textBody);
    lines.push('');
    lines.push(`--${boundary}`);
    lines.push(`Content-Type: application/pdf; name="${attachment.filename}"`);
    lines.push('Content-Transfer-Encoding: base64');
    lines.push(`Content-Disposition: attachment; filename="${attachment.filename}"`);
    lines.push('');
    lines.push(fileB64);
    lines.push('');
    lines.push(`--${boundary}--`);
  } else {
    lines.push('Content-Type: text/plain; charset="UTF-8"');
    lines.push('');
    lines.push(textBody);
  }

  return encodeBase64Url(lines.join('\r\n'));
}

async function sendEmail({ to, subject, textBody, attachment }) {
  const status = await getConnectionStatus();
  if (!status.connected || !isGmailOAuthConfigured()) {
    return {
      mode: 'demo_simulated',
      status: 'demo_simulated',
      providerMessageId: `demo-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    };
  }

  const stored = await getStoredTokens();
  const client = createOAuthClient();
  client.setCredentials(stored.tokens);

  client.on('tokens', async (newTokens) => {
    await saveTokens({
      ...stored,
      tokens: { ...stored.tokens, ...newTokens },
    });
  });

  const google = getGoogle();
  const gmail = google.gmail({ version: 'v1', auth: client });
  const raw = buildMimeMessage({
    from: stored.email,
    to,
    subject,
    textBody,
    attachment,
  });

  const sent = await gmail.users.messages.send({
    userId: 'me',
    requestBody: { raw },
  });

  return {
    mode: 'gmail_api',
    status: 'sent',
    providerMessageId: sent.data?.id || '',
  };
}

module.exports = {
  isGmailOAuthConfigured,
  getConnectionStatus,
  getAuthUrl,
  handleOAuthCallback,
  clearTokens,
  sendEmail,
};
