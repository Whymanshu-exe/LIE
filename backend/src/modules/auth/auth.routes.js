const { Router } = require('express');
const { authenticate } = require('../../middlewares/authenticate');
const validate = require('../../middlewares/validate');
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');
const { getCurrentUser, loginWithGoogle, logout } = require('./auth.controller');

const router = Router();

const googleLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({
    success: false,
    message: 'Too many sign-in attempts. Try again later.',
    error: { code: 'RATE_LIMIT_EXCEEDED' }
  })
});

router.post(
  '/google',
  googleLoginLimiter,
  validate(z.object({
    body: z.object({ credential: z.string().min(1).max(8192) }),
    params: z.object({}),
    query: z.object({})
  })),
  loginWithGoogle
);
router.get('/me', authenticate, getCurrentUser);
router.post('/logout', authenticate, logout);

module.exports = router;