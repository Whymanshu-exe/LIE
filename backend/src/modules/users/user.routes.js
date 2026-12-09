const { Router } = require('express');
const { z } = require('zod');
const { authenticate, authorize } = require('../../middlewares/authenticate');
const validate = require('../../middlewares/validate');
const controller = require('./user.controller');

const router = Router();
const profileSubjects = ['Mathematics', 'Science', 'Computer Science', 'English'];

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
router.patch(
  '/me/profile',
  authorize('STUDENT'),
  validate(z.object({
    body: z.object({
      displayName: z.string().trim().min(1).max(160),
      profileAvatar: z.string().regex(/^avatar-[1-8]$/),
      grade: z.number().int().min(1).max(12).nullable().optional(),
      subjects: z.array(z.enum(profileSubjects)).min(1).max(profileSubjects.length)
    }),
    params: z.object({}),
    query: z.object({})
  })),
  controller.updateStudentProfile
);

module.exports = router;
