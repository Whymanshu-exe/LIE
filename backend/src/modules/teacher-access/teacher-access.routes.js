const { Router } = require('express');
const { z } = require('zod');
const { authenticate, authorize, requireAdmin } = require('../../middlewares/authenticate');
const validate = require('../../middlewares/validate');
const controller = require('./teacher-access.controller');

const router = Router();
const empty = z.object({});
const requestIdParams = z.object({ requestId: z.string().uuid() });

router.use(authenticate);
router.get('/me', controller.getMyRequest);
router.post(
  '/requests',
  authorize('STUDENT'),
  validate(z.object({
    body: z.object({ message: z.string().trim().max(1000).optional() }),
    params: empty,
    query: empty
  })),
  controller.requestAccess
);
router.get(
  '/requests',
  requireAdmin,
  validate(z.object({
    body: empty,
    params: empty,
    query: z.object({ status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional() })
  })),
  controller.listRequests
);
router.patch(
  '/requests/:requestId',
  requireAdmin,
  validate(z.object({
    body: z.object({ decision: z.enum(['APPROVED', 'REJECTED']) }),
    params: requestIdParams,
    query: empty
  })),
  controller.resolveRequest
);

module.exports = router;
