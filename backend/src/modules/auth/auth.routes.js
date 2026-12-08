const { Router } = require('express');
const { authenticate } = require('../../middlewares/authenticate');
const validate = require('../../middlewares/validate');
const { z } = require('zod');
const { getCurrentUser, loginWithGoogle, logout } = require('./auth.controller');

const router = Router();

router.post(
  '/google',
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