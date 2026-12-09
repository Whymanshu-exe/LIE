const { rateLimit } = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const Redis = require('ioredis');
const config = require('../config/env');

let rateLimitRedis;
if (config.redisUrl) {
  rateLimitRedis = new Redis(config.redisUrl, {
    commandTimeout: 5000,
    connectTimeout: 5000,
    lazyConnect: true,
    maxRetriesPerRequest: 1
  });
  rateLimitRedis.on('error', (error) => {
    console.error(JSON.stringify({
      event: 'apex.redis_rate_limit_error',
      errorName: error.name
    }));
  });
}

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

function createUserRateLimiter(limit, message, code) {
  return rateLimit({
    windowMs: config.rateLimitWindowMs,
    limit,
    keyGenerator: (req) => req.user.id,
    ...(rateLimitRedis ? {
      store: new RedisStore({
        prefix: `lie:${code.toLowerCase()}:`,
        sendCommand: (...args) => rateLimitRedis.call(...args)
      })
    } : {}),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message,
        error: { code }
      });
    }
  });
}

const materialUploadRateLimiter = createUserRateLimiter(
  10,
  'Too many material uploads. Please try again later.',
  'MATERIAL_UPLOAD_RATE_LIMIT_EXCEEDED'
);
const learningDeckRateLimiter = createUserRateLimiter(
  5,
  'Too many deck generations. Please try again later.',
  'LEARNING_DECK_RATE_LIMIT_EXCEEDED'
);
const teacherQuizGenerationRateLimiter = createUserRateLimiter(
  15,
  'Too many AI quiz generations. Please try again later.',
  'QUIZ_GENERATION_RATE_LIMIT_EXCEEDED'
);

async function closeRateLimitRedis() {
  if (!rateLimitRedis) return;
  await rateLimitRedis.quit();
  rateLimitRedis = null;
}

module.exports = {
  closeRateLimitRedis,
  generalRateLimiter,
  learningDeckRateLimiter,
  materialUploadRateLimiter,
  teacherQuizGenerationRateLimiter
};
