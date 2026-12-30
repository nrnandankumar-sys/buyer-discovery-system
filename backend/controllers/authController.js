const bcrypt = require('bcryptjs');
const { repos } = require('../services/dataService');
const { signToken } = require('../middleware/auth');
const { normalizeEmail } = require('../utils/normalize');
const { isValidEmailSyntax, validateRequiredFields } = require('../utils/validators');

async function register(req, res, next) {
  try {
    const { name, email, password, companyName } = req.body || {};
    const missing = validateRequiredFields({ name, email, password }, ['name', 'email', 'password']);
    if (missing.length) {
      return res.status(400).json({ success: false, message: `Missing fields: ${missing.join(', ')}` });
    }
    if (!isValidEmailSyntax(email)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const normalized = normalizeEmail(email);
    const existing = await repos.users.findOne({ email: normalized });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await repos.users.create({
      name: String(name).trim(),
      email: normalized,
      passwordHash,
      role: 'user',
      companyName: String(companyName || process.env.COMPANY_NAME || 'My Export Company').trim(),
    });

    const token = signToken(user);
    return res.status(201).json({
      success: true,
      data: {
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          companyName: user.companyName,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }
    const normalized = normalizeEmail(email);
    const user = await repos.users.findOne({ email: normalized });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
    const match = await bcrypt.compare(String(password), user.passwordHash);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.json({
      success: true,
      data: {
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          companyName: user.companyName,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res, next) {
  try {
    const user = await repos.users.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    return res.json({
      success: true,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        companyName: user.companyName,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { register, login, me };
