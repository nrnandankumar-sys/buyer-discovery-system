const jwt = require('jsonwebtoken');

const DEV_FALLBACK_SECRET = 'dev_secret_change_in_production_tradepulse_ai';

function getJwtSecret() {
  const configured = (process.env.JWT_SECRET || '').trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_DEMO_SECRET !== 'true') {
    throw new Error('JWT_SECRET must be set to a strong secret in production.');
  }
  return DEV_FALLBACK_SECRET;
}

function assertJwtConfig() {
  const isProd = process.env.NODE_ENV === 'production';
  const secret = (process.env.JWT_SECRET || '').trim();
  if (isProd && process.env.ALLOW_INSECURE_DEMO_SECRET !== 'true') {
    if (!secret || secret.length < 24 || secret.includes('change_this')) {
      throw new Error(
        'Production startup blocked: configure a strong JWT_SECRET (24+ random characters) in environment variables.'
      );
    }
  }
}

function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role || 'user',
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    let token = '';
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (req.query.token) {
      // Used for direct PDF preview/download links opened inside iframe/object
      token = String(req.query.token);
    }

    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const payload = jwt.verify(token, getJwtSecret());
    req.user = {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
    return next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Administrator permission required.' });
  }
  return next();
}

module.exports = { signToken, authenticate, requireAdmin, assertJwtConfig };
