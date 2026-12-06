const { Router } = require('express');
const { z } = require('zod');
const { authenticate } = require('../../middlewares/authenticate');
const validate = require('../../middlewares/validate');
const controller = require('./user.controller');

const router = Router();

router.use(authenticate);
router.get('/me', controller.getCurrentUser);
router.patch(
  '/me',
  validate(z.object({
    body: z.object({ name: z.string().trim().min(1).max(160) }),
    params: z.object({}),
    query: z.object({})
  })),
  controller.updateCurrentUser
);

module.exports = router;
