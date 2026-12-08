const path = require('node:path');
const { createHash } = require('node:crypto');
const prisma = require('../../config/prisma');
const httpError = require('../../utils/httpError');
const { createApexService } = require('./apex.service');
const { createLearningDeckGenerator } = require('./learning-deck.generator');
const { createDocumentIndexService } = require('./document-index.service');
const apexQueue = require('./apex.queue');
const apexCache = require('./apex.cache');
const apexEvents = require('./apex.events');
const { STRONG_MASTERY_THRESHOLD } = require('./intelligence/mastery.engine');

const MAX_TEXT_BYTES = 100 * 1024;
const MAX_DECK_TOPICS = 3;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const DECK_PROMPT_VERSION = 'v5-live-quiz';

function normalizeMaterialFile(file) {
  if (!file?.buffer?.length) {
    throw httpError(400, 'MATERIAL_FILE_REQUIRED', 'Choose a PDF, TXT, or Markdown file.');
  }

  const normalizedPath = String(file.originalname || '').replace(/\\/g, '/');
  const originalFileName = path.posix.basename(normalizedPath)
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .slice(0, 255);
  const extension = path.extname(originalFileName).toLowerCase();
  const fileBytes = Buffer.from(file.buffer);

  if (extension === '.pdf') {
    const header = fileBytes.subarray(0, 1024).toString('latin1');
    if (!header.includes('%PDF-')) {
      throw httpError(400, 'INVALID_MATERIAL_FILE', 'The uploaded file is not a valid PDF.');
    }
    return { originalFileName, mimeType: 'application/pdf', fileBytes };
  }

  if (extension !== '.txt' && extension !== '.md') {
    throw httpError(415, 'UNSUPPORTED_MATERIAL_TYPE', 'Upload a PDF, TXT, or Markdown file.');
  }
  if (fileBytes.length > MAX_TEXT_BYTES) {
    throw httpError(413, 'MATERIAL_TOO_LARGE', 'Text and Markdown files must be 100 KB or smaller.');
  }

  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(fileBytes);
  } catch {
    throw httpError(400, 'INVALID_MATERIAL_FILE', 'Text files must use UTF-8 encoding.');
  }
  if (!text.trim() || text.includes('\u0000')) {
    throw httpError(400, 'INVALID_MATERIAL_FILE', 'The uploaded text file is empty or invalid.');
  }

  return {
    originalFileName,
    mimeType: extension === '.md' ? 'text/markdown' : 'text/plain',
    fileBytes
  };
}

function createLearningDeckService(
  database = prisma,
  generator = createLearningDeckGenerator(),
  masteryService = createApexService(database),
  queue = apexQueue,
  cache = apexCache,
  documentIndex = createDocumentIndexService(database)
) {
  async function uploadMaterial(user, data, file) {
    if (!['TEACHER', 'STUDENT'].includes(user.role)) {
      throw httpError(403, 'FORBIDDEN', 'Only teachers and students can upload learning materials.');
    }

    let classroomId = null;
    if (user.role === 'TEACHER') {
      if (!data.classroomId) {
        throw httpError(400, 'CLASSROOM_REQUIRED', 'Choose a classroom for teacher-provided material.');
      }
      const classroom = await database.classroom.findFirst({
        where: { id: data.classroomId, ownerId: user.id },
        select: { id: true }
      });
      if (!classroom) {
        throw httpError(404, 'CLASSROOM_NOT_FOUND', 'Classroom not found.');
      }
      classroomId = classroom.id;
    } else if (data.classroomId) {
      throw httpError(400, 'STUDENT_MATERIAL_MUST_BE_PRIVATE', 'Student uploads are private.');
    }

    const normalized = normalizeMaterialFile(file);
    const material = await database.apexMaterial.create({
      data: {
        uploadedById: user.id,
        classroomId,
        title: data.title.trim(),
        ...normalized
      },
      select: materialSelect
    });

    try {
      await queue.enqueueMaterialIngestion(material.id);
    } catch {
      await database.apexMaterial.update({
        where: { id: material.id },
        data: { ingestionStatus: 'FAILED', ingestionError: 'QUEUE_UNAVAILABLE' }
      });
      throw httpError(
        503,
        'APEX_QUEUE_UNAVAILABLE',
        'Material was uploaded, but background indexing is unavailable. Please try again later.'
      );
    }
    return material;
  }

  async function listMaterials(user, { cursor, limit = DEFAULT_PAGE_SIZE } = {}) {
    const where = user.role === 'TEACHER'
      ? { uploadedById: user.id }
      : {
          OR: [
            { uploadedById: user.id, classroomId: null },
            { classroom: { members: { some: { studentId: user.id } } } }
          ]
        };
    const rows = await database.apexMaterial.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: Math.min(limit, MAX_PAGE_SIZE) + 1,
      select: materialSelect
    });
    const hasMore = rows.length > Math.min(limit, MAX_PAGE_SIZE);
    const materials = hasMore ? rows.slice(0, -1) : rows;
    return {
      materials,
      nextCursor: hasMore ? materials.at(-1).id : null
    };
  }

  async function deleteMaterial(userId, materialId) {
    const result = await database.apexMaterial.deleteMany({
      where: { id: materialId, uploadedById: userId }
    });
    if (!result.count) {
      throw httpError(404, 'MATERIAL_NOT_FOUND', 'Learning material not found.');
    }
  }

  async function getAvailableMaterial(studentId, materialId) {
    const material = await database.apexMaterial.findFirst({
      where: {
        id: materialId,
        OR: [
          { uploadedById: studentId, classroomId: null },
          { classroom: { members: { some: { studentId } } } }
        ]
      },
      select: {
        id: true,
        title: true,
        ingestionStatus: true
      }
    });
    if (!material) {
      throw httpError(404, 'MATERIAL_NOT_FOUND', 'Learning material not found.');
    }
    return material;
  }

  async function selectWeakTopics(studentId) {
    const mastery = await masteryService.getStudentMastery(studentId);
    return mastery.topics
      .filter((topic) => topic.masteryScore !== null
        && topic.masteryScore < STRONG_MASTERY_THRESHOLD)
      .sort((left, right) => left.masteryScore - right.masteryScore
        || left.name.localeCompare(right.name))
      .slice(0, MAX_DECK_TOPICS)
      .map(({ id, name, subjectName, masteryScore }) => ({
        id,
        name,
        subjectName,
        masteryScore
      }));
  }

  function createRequestFingerprint(studentId, material, topics) {
    return createHash('sha256').update(JSON.stringify({
      version: DECK_PROMPT_VERSION,
      studentId,
      materialId: material.id,
      topics
    })).digest('hex');
  }

  async function publishJobUpdate(jobId) {
    try {
      if (!database.learningDeckJob?.findUnique) return;
      const job = await database.learningDeckJob.findUnique({
        where: { id: jobId },
        include: { deck: { include: deckInclude } }
      });
      if (job) await apexEvents.publishJob(jobId, mapJob(job));
    } catch {
      // best effort
    }
  }

  async function generateStudentDeck(studentId, materialId) {
    const material = await getAvailableMaterial(studentId, materialId);
    const topics = await selectWeakTopics(studentId);
    const requestFingerprint = createRequestFingerprint(studentId, material, topics);
    const privateCacheKey = `apex:deck:${studentId}:${requestFingerprint}`;
    const cached = await cache.get(privateCacheKey);
    if (cached) return { cached: true, deck: cached, job: null };

    const existingDeck = await database.learningDeck.findFirst({
      where: { studentId, cacheKey: requestFingerprint },
      include: deckInclude
    });
    if (existingDeck) {
      const deck = mapDeck(existingDeck, true);
      await cache.set(privateCacheKey, deck);
      return { cached: true, deck, job: null };
    }

    let job = await database.learningDeckJob.findFirst({
      where: { studentId, requestFingerprint },
      include: { deck: { include: deckInclude } }
    });
    if (job?.status === 'COMPLETED' && job.deck) {
      const deck = mapDeck(job.deck, true);
      await cache.set(privateCacheKey, deck);
      return { cached: true, deck, job: null };
    }
    if (job?.status === 'QUEUED' || job?.status === 'PROCESSING') {
      return { cached: false, deck: null, job: mapJob(job) };
    }

    if (job) {
      job = await database.learningDeckJob.update({
        where: { id: job.id },
        data: { status: 'QUEUED', progress: 0, errorCode: null, completedAt: null }
      });
    } else {
      try {
        job = await database.learningDeckJob.create({
          data: {
            studentId,
            materialId,
            requestFingerprint,
            topics,
            status: 'QUEUED'
          }
        });
      } catch (error) {
        if (error.code !== 'P2002') throw error;
        job = await database.learningDeckJob.findFirst({
          where: { studentId, requestFingerprint }
        });
        if (!job) throw error;
      }
    }

    try {
      await queue.enqueueDeckGeneration(job.id);
    } catch {
      await database.learningDeckJob.update({
        where: { id: job.id },
        data: { status: 'FAILED', errorCode: 'QUEUE_UNAVAILABLE' }
      });
      await publishJobUpdate(job.id);
      throw httpError(
        503,
        'APEX_QUEUE_UNAVAILABLE',
        'Deck generation is temporarily unavailable. Please try again later.'
      );
    }
    await publishJobUpdate(job.id);
    return { cached: false, deck: null, job: mapJob(job) };
  }

  async function processDeckGenerationJob(jobId) {
    const job = await database.learningDeckJob.findUnique({
      where: { id: jobId },
      include: {
        material: {
          select: {
            id: true,
            title: true,
            uploadedById: true,
            classroomId: true,
            ingestionStatus: true
          }
        }
      }
    });
    if (!job || job.status === 'COMPLETED') return;
    const sourceIsAccessible = job.material.classroomId
      ? await database.classroomMember.findUnique({
          where: {
            classroomId_studentId: {
              classroomId: job.material.classroomId,
              studentId: job.studentId
            }
          },
          select: { studentId: true }
        })
      : job.material.uploadedById === job.studentId;
    if (!sourceIsAccessible) {
      throw httpError(404, 'MATERIAL_NOT_FOUND', 'Learning material not found.');
    }
    await database.learningDeckJob.update({
      where: { id: jobId },
      data: { status: 'PROCESSING', progress: 10, errorCode: null }
    });
    await publishJobUpdate(jobId);
    await apexEvents.publishJob(jobId, { id: job.id, status: 'PROCESSING', progress: 10, errorCode: null, createdAt: job.createdAt, completedAt: null, partialDeck: { title: job.material?.title || 'Live quiz', questions: [] }, deck: null });

    const topics = job.topics;
    const cacheKey = `apex:deck:${job.studentId}:${job.requestFingerprint}`;
    const existingDeck = await database.learningDeck.findFirst({
      where: { studentId: job.studentId, cacheKey: job.requestFingerprint },
      include: deckInclude
    });
    if (existingDeck) {
      const mappedDeck = mapDeck(existingDeck, true);
      await completeJob(database, job, existingDeck.id);
      await cache.set(cacheKey, mappedDeck);
      return mappedDeck;
    }

    const generatedCacheKey = `apex:generated:${job.studentId}:${job.requestFingerprint}`;
    let generated = await cache.get(generatedCacheKey);
    const generationWasCached = Boolean(generated);
    const startedAt = Date.now();
    if (!generated) {
      const queries = topics.length
        ? topics.map(({ name, subjectName }) => `${subjectName}: ${name}`)
        : [`Key ideas, examples, misconceptions, and practice from ${job.material.title}`];
      const retrieveChunks = job.material.ingestionStatus === 'READY'
        ? documentIndex.retrieveRelevantChunks
        : documentIndex.retrieveSourceChunks;
      const retrievalOptions = {
        materialId: job.materialId,
        queries
      };
      if (job.material.ingestionStatus === 'READY') {
        retrievalOptions.studentId = job.studentId;
      }
      const relevantChunks = await retrieveChunks(retrievalOptions);
      if (!relevantChunks.length) {
        throw httpError(422, 'NO_RELEVANT_DOCUMENT_CONTENT', 'No relevant text was found in this material.');
      }

      await database.learningDeckJob.update({
        where: { id: jobId },
        data: { progress: 35 }
      });
      await publishJobUpdate(jobId);
      try {
        let lastPublished = 0;
        generated = await generator.generate({
          material: job.material,
          topics,
          relevantChunks,
          onPartial: async (partial) => {
            const questionCount = Array.isArray(partial?.questions) ? partial.questions.length : 0;
            if (questionCount <= lastPublished && !partial?.title) return;
            lastPublished = Math.max(lastPublished, questionCount);
            const progress = Math.min(95, 40 + Math.round((questionCount / 4) * 50));
            await database.learningDeckJob.update({
              where: { id: jobId },
              data: { progress, errorCode: null }
            }).catch(() => {});
            const partialDeck = {
              title: partial.title || job.material?.title || 'Live quiz',
              questions: partial.questions || []
            };
            await cache.set(`apex:jobpartial:${jobId}`, partialDeck);
            await apexEvents.publishJob(jobId, {
              id: job.id,
              status: 'PROCESSING',
              progress,
              errorCode: null,
              createdAt: job.createdAt,
              completedAt: null,
              partialDeck,
              deck: null
            });
          }
        });
        await cache.set(generatedCacheKey, generated);
      } catch (error) {
        await database.learningDeckJob.update({
          where: { id: jobId },
          data: { status: 'FAILED', errorCode: error.code || 'GENERATION_FAILED' }
        }).catch(() => {});
        await publishJobUpdate(jobId);
        await recordGenerationUsage(database, {
          userId: job.studentId,
          materialId: job.materialId,
          jobId,
          status: 'FAILED',
          modelName: generator.model,
          latencyMs: Date.now() - startedAt,
          errorCode: error.code
        });
        throw error;
      }
    }

    let deck;
    try {
      deck = await database.learningDeck.create({
        data: {
          studentId: job.studentId,
          sourceMaterialId: job.materialId,
          title: generated.title,
          modelName: generated.modelName,
          cacheKey: job.requestFingerprint,
          slides: { questions: generated.questions },
          ...(topics.length
            ? { topics: { create: topics.map(({ id }) => ({ topicId: id })) } }
            : {})
        },
        include: deckInclude
      });
    } catch (error) {
      if (error.code !== 'P2002') throw error;
      deck = await database.learningDeck.findFirst({
        where: { studentId: job.studentId, cacheKey: job.requestFingerprint },
        include: deckInclude
      });
      if (!deck) throw error;
    }

    const mappedDeck = mapDeck(deck, true);
    await completeJob(database, job, deck.id);
    await publishJobUpdate(job.id);
    await cache.set(cacheKey, mappedDeck);
    if (!generationWasCached) {
      await recordGenerationUsage(database, {
        userId: job.studentId,
        materialId: job.materialId,
        jobId,
        status: 'SUCCEEDED',
        modelName: generated.modelName,
        latencyMs: Date.now() - startedAt,
        ...generated.usage
      });
    }
    return mappedDeck;
  }

  async function getStudentDeckJob(studentId, jobId) {
    const job = await database.learningDeckJob.findFirst({
      where: { id: jobId, studentId },
      include: { deck: { include: deckInclude } }
    });
    if (!job) throw httpError(404, 'LEARNING_DECK_JOB_NOT_FOUND', 'Learning deck job not found.');
    const mapped = mapJob(job);
    if (mapped.status !== 'COMPLETED') {
      const partialDeck = await cache.get(`apex:jobpartial:${jobId}`);
      if (partialDeck?.questions?.length) mapped.partialDeck = partialDeck;
    }
    return mapped;
  }

  async function listStudentDecks(studentId, { cursor, limit = DEFAULT_PAGE_SIZE } = {}) {
    const pageSize = Math.min(limit, MAX_PAGE_SIZE);
    const rows = await database.learningDeck.findMany({
      where: { studentId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: pageSize + 1,
      select: { ...deckListSelect, slides: false }
    });
    const hasMore = rows.length > pageSize;
    const decks = hasMore ? rows.slice(0, -1) : rows;
    return {
      decks: decks.map((deck) => mapDeck(deck, false)),
      nextCursor: hasMore ? decks.at(-1).id : null
    };
  }

  async function explainDeckQuestion(studentId, { materialId, question, selectedOptionIndex }) {
    const material = await getAvailableMaterial(studentId, materialId);
    const selectedOption = Number.isInteger(selectedOptionIndex)
      ? question.options?.[selectedOptionIndex]
      : null;
    const queries = [question.prompt, ...(question.options || [])].filter(Boolean).slice(0, 8);
    const relevantChunks = material.ingestionStatus === 'READY'
      ? await documentIndex.retrieveRelevantChunks({ materialId: material.id, queries })
      : await documentIndex.retrieveSourceChunks({ materialId: material.id, queries });
    return generator.explainAnswer({
      material,
      question,
      selectedOption,
      relevantChunks
    });
  }

  async function getStudentDeck(studentId, deckId) {
    const cacheKey = `apex:deck-detail:${studentId}:${deckId}`;
    const cached = await cache.get(cacheKey);
    if (cached) return cached;

    const deck = await database.learningDeck.findFirst({
      where: { id: deckId, studentId },
      include: deckInclude
    });
    if (!deck) {
      throw httpError(404, 'LEARNING_DECK_NOT_FOUND', 'Learning deck not found.');
    }
    const mappedDeck = mapDeck(deck, true);
    await cache.set(cacheKey, mappedDeck);
    return mappedDeck;
  }

  return {
    deleteMaterial,
    explainDeckQuestion,
    generateStudentDeck,
    getStudentDeck,
    getStudentDeckJob,
    listMaterials,
    listStudentDecks,
    processDeckGenerationJob,
    uploadMaterial
  };
}

async function completeJob(database, job, deckId) {
  await database.learningDeckJob.update({
    where: { id: job.id },
    data: {
      status: 'COMPLETED',
      progress: 100,
      deckId,
      completedAt: new Date(),
      errorCode: null
    }
  });
}

async function recordGenerationUsage(database, usage) {
  try {
    await database.apexAiUsage.create({
      data: {
        userId: usage.userId,
        materialId: usage.materialId,
        jobId: usage.jobId,
        taskType: 'DECK_GENERATION',
        status: usage.status,
        modelName: usage.modelName,
        latencyMs: usage.latencyMs,
        promptTokens: usage.promptTokens ?? null,
        outputTokens: usage.outputTokens ?? null,
        totalTokens: usage.totalTokens ?? null,
        errorCode: typeof usage.errorCode === 'string' ? usage.errorCode.slice(0, 80) : null
      }
    });
  } catch (error) {
    console.error(JSON.stringify({
      event: 'apex.usage_record_failed',
      errorName: error.name
    }));
  }
}

const materialSelect = {
  id: true,
  title: true,
  originalFileName: true,
  mimeType: true,
  ingestionStatus: true,
  ingestionError: true,
  indexedAt: true,
  createdAt: true,
  classroom: { select: { id: true, name: true } },
  uploadedBy: { select: { id: true, name: true, displayName: true } }
};

const deckTopicSelect = {
  topic: {
    select: {
      id: true,
      name: true,
      subject: { select: { id: true, name: true } }
    }
  }
};

const deckListSelect = {
  id: true,
  title: true,
  modelName: true,
  createdAt: true,
  sourceMaterial: { select: { id: true, title: true, mimeType: true } },
  topics: { select: deckTopicSelect }
};

const deckInclude = {
  sourceMaterial: { select: { id: true, title: true, mimeType: true } },
  topics: { select: deckTopicSelect }
};

function mapDeck(deck, includeSlides) {
  const result = {
    id: deck.id,
    title: deck.title,
    modelName: deck.modelName,
    createdAt: deck.createdAt,
    sourceMaterial: deck.sourceMaterial,
    topics: deck.topics.map(({ topic }) => ({
      id: topic.id,
      name: topic.name,
      subject: topic.subject
    }))
  };
  if (includeSlides) {
    const payload = deck.slides || {};
    // Backward compat: old decks stored slides[], new stores questions[]
    result.questions = Array.isArray(payload.questions) ? payload.questions : Array.isArray(payload) ? [] : [];
    result.slides = Array.isArray(payload) ? payload : [];
  }
  return result;
}

function mapJob(job) {
  return {
    id: job.id,
    status: job.status,
    progress: job.progress,
    errorCode: job.errorCode,
    createdAt: job.createdAt,
    completedAt: job.completedAt,
    partialDeck: job.partialDeck || null,
    deck: job.deck ? mapDeck(job.deck, true) : null
  };
}

const defaultService = createLearningDeckService();

module.exports = {
  ...defaultService,
  createLearningDeckService,
  MAX_DECK_TOPICS,
  MAX_PAGE_SIZE,
  MAX_TEXT_BYTES,
  normalizeMaterialFile
};
