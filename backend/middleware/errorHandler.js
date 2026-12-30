function errorHandler(err, req, res, next) {
  const isProd = process.env.NODE_ENV === 'production';
  console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err.message);

  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'A record with this unique identifier already exists.',
      ...(isProd ? {} : { error: err.message }),
    });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Request data failed validation.',
      ...(isProd ? {} : { error: err.message }),
    });
  }
  if (err.message && err.message.startsWith('CORS blocked')) {
    return res.status(403).json({
      success: false,
      message: 'Origin not allowed by CORS policy.',
    });
  }

  const status = err.statusCode || 500;
  return res.status(status).json({
    success: false,
    message: status >= 500 && isProd ? 'Internal server error.' : err.message || 'Internal server error.',
  });
}

module.exports = { errorHandler };
