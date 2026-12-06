const { Router } = require('express');
const { z } = require('zod');
const { authenticate, authorize } = require('../../middlewares/authenticate');
const validate = require('../../middlewares/validate');
const controller = require('./classroom.controller');

const router = Router();
const classroomParams = z.object({ classroomId: z.string().uuid() });
const emptyBody = z.object({});

router.use(authenticate);

router.post(
  '/',
  authorize('TEACHER'),
  validate(z.object({
    body: z.object({
      name: z.string().trim().min(2).max(120),
      description: z.string().trim().max(1000).optional()
    }),
    params: z.object({}),
    query: z.object({})
  })),
  controller.createClassroom
);
router.get('/', controller.listClassrooms);
router.get(
  '/:classroomId',
  validate(z.object({ body: emptyBody, params: classroomParams, query: z.object({}) })),
  controller.getClassroom
);
router.patch(
  '/:classroomId',
  authorize('TEACHER'),
  validate(z.object({
    body: z.object({
      name: z.string().trim().min(2).max(120).optional(),
      description: z.string().trim().max(1000).nullable().optional()
    }).refine((body) => Object.keys(body).length > 0),
    params: classroomParams,
    query: z.object({})
  })),
  controller.updateClassroom
);
router.delete(
  '/:classroomId',
  authorize('TEACHER'),
  validate(z.object({ body: emptyBody, params: classroomParams, query: z.object({}) })),
  controller.deleteClassroom
);
router.post(
  '/:classroomId/students',
  authorize('TEACHER'),
  validate(z.object({
    body: z.object({ email: z.email().max(320) }),
    params: classroomParams,
    query: z.object({})
  })),
  controller.enrollStudent
);
router.get(
  '/:classroomId/students',
  authorize('TEACHER'),
  validate(z.object({ body: emptyBody, params: classroomParams, query: z.object({}) })),
  controller.listStudents
);
router.delete(
  '/:classroomId/students/:studentId',
  authorize('TEACHER'),
  validate(z.object({
    body: emptyBody,
    params: z.object({
      classroomId: z.string().uuid(),
      studentId: z.string().uuid()
    }),
    query: z.object({})
  })),
  controller.removeStudent
);

module.exports = router;
