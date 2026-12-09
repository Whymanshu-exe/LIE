const { Router } = require('express');
const { z } = require('zod');
const { authenticate, authorize } = require('../../middlewares/authenticate');
const { teacherQuizGenerationRateLimiter } = require('../../middlewares/rateLimiter');
const validate = require('../../middlewares/validate');
const controller = require('./education.controller');
const { MAX_GENERATED_QUESTIONS } = require('./quiz.generator');

const router = Router();
const empty = z.object({});
const subjectParams = z.object({ subjectId: z.string().uuid() });
const quizParams = z.object({ quizId: z.string().uuid() });

const questionSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
  options: z.array(z.string().trim().min(1).max(500)).min(2).max(6),
  correctOption: z.number().int().min(0).max(5),
  explanation: z.string().trim().max(2000).optional(),
  topicIds: z.array(z.string().uuid()).min(1).max(20).optional()
});

router.use(authenticate);
router.get('/summary', controller.getSummary);
router.get('/attempts', controller.listAttempts);
router.get('/subjects', authorize('TEACHER'), controller.listSubjects);
router.post(
  '/subjects',
  authorize('TEACHER'),
  validate(z.object({
    body: z.object({
      name: z.string().trim().min(1).max(120),
      description: z.string().trim().max(1000).optional()
    }),
    params: empty,
    query: empty
  })),
  controller.createSubject
);
router.post(
  '/subjects/:subjectId/topics',
  authorize('TEACHER'),
  validate(z.object({
    body: z.object({ name: z.string().trim().min(1).max(120) }),
    params: subjectParams,
    query: empty
  })),
  controller.createTopic
);
router.get('/quizzes', controller.listQuizzes);
router.post(
  '/quizzes/generate',
  authorize('TEACHER'),
  teacherQuizGenerationRateLimiter,
  validate(z.object({
    body: z.object({
      subjectId: z.string().uuid().optional(),
      subjectName: z.string().trim().min(1).max(120).optional(),
      topicName: z.string().trim().min(1).max(120).optional(),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']),
      questionCount: z.number().int().min(1).max(MAX_GENERATED_QUESTIONS)
    }).refine((body) => Boolean(body.subjectId || body.subjectName), {
      message: 'Select a subject or enter a subject name.'
    }),
    params: empty,
    query: empty
  })),
  controller.generateQuiz
);
router.post(
  '/quizzes',
  authorize('TEACHER'),
  validate(z.object({
    body: z.object({
      title: z.string().trim().min(1).max(160),
      description: z.string().trim().max(1000).optional(),
      topicId: z.string().uuid(),
      classroomId: z.string().uuid(),
      questions: z.array(questionSchema).min(1).max(30)
    }),
    params: empty,
    query: empty
  })),
  controller.createQuiz
);
router.get(
  '/quizzes/:quizId',
  validate(z.object({ body: empty, params: quizParams, query: empty })),
  controller.getQuiz
);
router.post(
  '/quizzes/:quizId/attempts',
  authorize('STUDENT'),
  validate(z.object({
    body: z.object({
      answers: z.array(z.object({
        questionId: z.string().uuid(),
        selectedOption: z.number().int().min(0).max(5),
        confidence: z.enum(['LOW', 'MEDIUM', 'HIGH'])
      })).min(1).max(30)
    }),
    params: quizParams,
    query: empty
  })),
  controller.submitAttempt
);

module.exports = router;
