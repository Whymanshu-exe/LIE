const { rateLimit } = require('express-rate-limit');
const config = require('../config/env');

const generalRateLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  limit: config.rateLimitMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many requests. Please try again later.',
      error: { code: 'RATE_LIMIT_EXCEEDED' }
    });
  }
});

module.exports = { generalRateLimiter };
