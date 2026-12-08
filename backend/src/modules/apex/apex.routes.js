const { Router } = require('express');
const { z } = require('zod');
const { authenticate, authorize } = require('../../middlewares/authenticate');
const validate = require('../../middlewares/validate');
const {
  learningDeckRateLimiter,
  materialUploadRateLimiter
} = require('../../middlewares/rateLimiter');
const { uploadMaterialFile } = require('./material-upload.middleware');
const controller = require('./apex.controller');
const deckController = require('./learning-deck.controller');

const router = Router();
const empty = z.object({});
const topicParams = z.object({ topicId: z.string().uuid() });
const emptyParams = z.object({});
const emptyQuery = z.object({});
const paginationQuery = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

router.use(authenticate);
router.get('/student/mastery', authorize('STUDENT'), controller.getStudentMastery);
router.get('/student/knowledge-graph', authorize('STUDENT'), controller.getStudentKnowledgeGraph);
router.post(
  '/materials',
  materialUploadRateLimiter,
  uploadMaterialFile,
  validate(z.object({
    body: z.object({
      title: z.string().trim().min(1).max(160),
      classroomId: z.string().uuid().optional()
    }),
    params: emptyParams,
    query: emptyQuery
  })),
  deckController.uploadMaterial
);
router.get(
  '/materials',
  validate(z.object({ body: empty, params: emptyParams, query: paginationQuery })),
  deckController.listMaterials
);
router.delete(
  '/materials/:materialId',
  validate(z.object({
    body: empty,
    params: z.object({ materialId: z.string().uuid() }),
    query: emptyQuery
  })),
  deckController.deleteMaterial
);
router.post(
  '/student/decks/generate',
  authorize('STUDENT'),
  learningDeckRateLimiter,
  validate(z.object({
    body: z.object({ materialId: z.string().uuid() }),
    params: emptyParams,
    query: emptyQuery
  })),
  deckController.generateStudentDeck
);
router.get(
  '/student/decks',
  authorize('STUDENT'),
  validate(z.object({ body: empty, params: emptyParams, query: paginationQuery })),
  deckController.listStudentDecks
);
router.get(
  '/student/decks/jobs/:jobId',
  authorize('STUDENT'),
  validate(z.object({
    body: empty,
    params: z.object({ jobId: z.string().uuid() }),
    query: emptyQuery
  })),
  deckController.getStudentDeckJob
);
router.get(
  '/student/decks/jobs/:jobId/events',
  authorize('STUDENT'),
  validate(z.object({
    body: empty,
    params: z.object({ jobId: z.string().uuid() }),
    query: emptyQuery
  })),
  deckController.streamStudentDeckJob
);
router.get(
  '/student/decks/:deckId',
  authorize('STUDENT'),
  validate(z.object({
    body: empty,
    params: z.object({ deckId: z.string().uuid() }),
    query: emptyQuery
  })),
  deckController.getStudentDeck
);
router.post(
  '/student/decks/explain',
  authorize('STUDENT'),
  learningDeckRateLimiter,
  validate(z.object({
    body: z.object({
      materialId: z.string().uuid(),
      questionIndex: z.number().int().min(0).max(20).optional(),
      selectedOptionIndex: z.number().int().min(0).max(3).nullable().optional(),
      question: z.object({
        prompt: z.string().trim().min(1).max(220),
        options: z.array(z.string().trim().min(1).max(120)).min(2).max(6),
        correctOptionIndex: z.number().int().min(0).max(5),
        explanation: z.string().trim().max(300).optional().default('')
      }).strict()
    }).strict(),
    params: emptyParams,
    query: emptyQuery
  })),
  deckController.explainDeckQuestion
);
router.get(
  '/topics/:topicId/prerequisites',
  authorize('TEACHER'),
  validate(z.object({ body: empty, params: topicParams, query: empty })),
  controller.listTopicPrerequisites
);
router.post(
  '/topics/:topicId/prerequisites',
  authorize('TEACHER'),
  validate(z.object({
    body: z.object({ prerequisiteTopicId: z.string().uuid() }),
    params: topicParams,
    query: empty
  })),
  controller.createTopicPrerequisite
);
router.delete(
  '/topics/:topicId/prerequisites/:prerequisiteTopicId',
  authorize('TEACHER'),
  validate(z.object({
    body: empty,
    params: z.object({
      topicId: z.string().uuid(),
      prerequisiteTopicId: z.string().uuid()
    }),
    query: empty
  })),
  controller.deleteTopicPrerequisite
);

module.exports = router;
