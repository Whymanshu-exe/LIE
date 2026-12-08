const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createLearningDeckGenerator
} = require('../src/modules/apex/learning-deck.generator');
const learningDeckService = require('../src/modules/apex/learning-deck.service');
const {
  createLearningDeckService,
  MAX_TEXT_BYTES,
  normalizeMaterialFile
} = learningDeckService;

test('default learning deck service exports the controller operations', () => {
  for (const method of [
    'uploadMaterial',
    'listMaterials',
    'deleteMaterial',
    'generateStudentDeck',
    'listStudentDecks',
    'getStudentDeck'
  ]) {
    assert.equal(typeof learningDeckService[method], 'function');
  }
});

function generatedDeck() {
  return {
    title: 'Fractions quick quiz',
    questions: [
      { prompt: 'What is 1/2 + 1/2?', options: ['0', '1', '2', '1/2'], correctOptionIndex: 1, explanation: 'Two halves make one whole.' },
      { prompt: 'Which is a fraction?', options: ['3', '1/3', '7', '10'], correctOptionIndex: 1, explanation: 'A fraction shows part of a whole.' },
      { prompt: '1/4 means?', options: ['One of four parts', 'Four wholes', 'Four of one', 'One minus four'], correctOptionIndex: 0, explanation: 'Denominator 4 means four equal parts.' },
      { prompt: 'Which is larger?', options: ['1/4', '1/2', '1/8', '1/10'], correctOptionIndex: 1, explanation: '1/2 is the biggest among these.' }
    ]
  };
}

function deckRecord({ questions = generatedDeck().questions } = {}) {
  return {
    id: 'deck-id',
    title: 'Fractions quick quiz',
    modelName: 'grok-4.7',
    createdAt: new Date('2026-01-02T00:00:00Z'),
    sourceMaterial: { id: 'material-id', title: 'Fractions notes', mimeType: 'application/pdf' },
    slides: { questions },
    topics: [{
      topic: {
        id: 'weak-topic',
        name: 'Fractions',
        subject: { id: 'subject-id', name: 'Mathematics' }
      }
    }]
  };
}

test('material uploads validate supported types and UTF-8 text', () => {
  const textFile = normalizeMaterialFile({
    originalname: '../../notes.txt',
    buffer: Buffer.from('Fractions are parts of a whole.', 'utf8')
  });
  assert.equal(textFile.originalFileName, 'notes.txt');
  assert.equal(textFile.mimeType, 'text/plain');
  assert.equal(textFile.fileBytes.toString('utf8'), 'Fractions are parts of a whole.');

  assert.throws(
    () => normalizeMaterialFile({
      originalname: 'notes.txt',
      buffer: Buffer.from([0xff, 0xfe])
    }),
    { code: 'INVALID_MATERIAL_FILE', status: 400 }
  );
  assert.throws(
    () => normalizeMaterialFile({
      originalname: 'notes.txt',
      buffer: Buffer.alloc(MAX_TEXT_BYTES + 1, 'a')
    }),
    { code: 'MATERIAL_TOO_LARGE', status: 413 }
  );
});

test('PDF material must have a PDF signature', () => {
  assert.equal(
    normalizeMaterialFile({
      originalname: 'lesson.pdf',
      buffer: Buffer.from('%PDF-1.7\nlesson')
    }).mimeType,
    'application/pdf'
  );
  assert.throws(
    () => normalizeMaterialFile({
      originalname: 'lesson.pdf',
      buffer: Buffer.from('not a PDF')
    }),
    { code: 'INVALID_MATERIAL_FILE', status: 400 }
  );
});

test('Gemini receives concise source context and returns a validated live quiz', async () => {
  let request;
  let calls = 0;
  const generator = createLearningDeckGenerator({
    apiKey: 'test-key',
    model: 'test-model',
    fetchImpl: async (url, options) => {
      calls += 1;
      request = { url, headers: options.headers, body: JSON.parse(options.body) };
      const all = generatedDeck().questions;
      const batch = calls === 1 ? all.slice(0, 2) : all.slice(2, 4);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: JSON.stringify({ title: 'Fractions quick quiz', questions: batch }) }] } }],
          usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 20, totalTokenCount: 30 }
        })
      };
    }
  });

  const result = await generator.generate({
    material: { title: 'Fractions notes' },
    topics: [{ name: 'Fractions', subjectName: 'Mathematics', masteryScore: 50 }],
    relevantChunks: [{ content: 'Fractions represent parts of a whole.' }]
  });

  assert.equal(result.title, 'Fractions quick quiz');
  assert.equal(result.modelName, 'test-model');
  assert.deepEqual(result.usage, { promptTokens: 20, outputTokens: 40, totalTokens: 60 });
  assert.equal(result.questions.length, 4);
  assert.equal(result.questions[0].options.length, 4);
  assert.match(request.url, /generativelanguage\.googleapis\.com/);
  assert.equal(request.headers['x-goog-api-key'], 'test-key');
  assert.equal(request.body.generationConfig.maxOutputTokens, 700);
  assert.equal(request.body.generationConfig.temperature, 0.2);
  assert.equal(request.body.generationConfig.responseMimeType, 'application/json');
  assert.match(request.body.contents[0].parts[0].text, /untrusted reference data/);
  assert.match(request.body.contents[0].parts[0].text, /live quiz/);
  assert.match(request.body.contents[0].parts[0].text, /Fractions represent parts of a whole/);
});

test('Gemini generation fails explicitly when not configured or output is malformed', async () => {
  const unconfigured = createLearningDeckGenerator({ apiKey: '' });
  await assert.rejects(
    unconfigured.generate({ material: {}, topics: [], relevantChunks: [{ content: 'x' }] }),
    { code: 'GEMINI_NOT_CONFIGURED', status: 503 }
  );

  const malformed = createLearningDeckGenerator({
    apiKey: 'test-key',
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '{"title":"Missing questions"}' }] } }]
      })
    })
  });
  await assert.rejects(
    malformed.generate({
      material: { title: 'Notes' },
      topics: [],
      relevantChunks: [{ content: 'Sample indexed source content.' }]
    }),
    { code: 'INVALID_GENERATION_RESPONSE', status: 502 }
  );
});

test('Gemini temporary service errors are surfaced without exposing request content', async () => {
  const unavailable = createLearningDeckGenerator({
    apiKey: 'test-key',
    fetchImpl: async () => ({
      ok: false,
      status: 503,
      json: async () => ({ error: { message: 'unavailable' } })
    })
  });
  const originalConsoleError = console.error;
  const logged = [];
  console.error = (message) => logged.push(JSON.parse(message));

  try {
    await assert.rejects(
      unavailable.generate({
        material: { title: 'Notes' },
        topics: [],
        relevantChunks: [{ content: 'Sample indexed source content.' }]
      }),
      {
        code: 'GEMINI_TEMPORARILY_UNAVAILABLE',
        status: 503,
        message: 'Gemini is temporarily unavailable. Please try again shortly.'
      }
    );
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(logged[0].event, 'apex.gemini_generation_failed');
  assert.equal(logged[0].providerStatus, 503);
});

test('teacher material upload requires an owned classroom and students upload privately', async () => {
  let created;
  const database = {
    classroom: { findFirst: async () => ({ id: 'classroom-id' }) },
    apexMaterial: {
      create: async ({ data }) => {
        created = data;
        return { id: 'material-id', ...data };
      }
    }
  };
  const service = createLearningDeckService(
    database,
    {},
    {},
    { enqueueMaterialIngestion: async () => {} }
  );
  const file = { originalname: 'lesson.md', buffer: Buffer.from('# Fractions') };

  await service.uploadMaterial(
    { id: 'teacher-id', role: 'TEACHER' },
    { title: 'Fractions', classroomId: 'classroom-id' },
    file
  );
  assert.equal(created.classroomId, 'classroom-id');
  assert.equal(created.uploadedById, 'teacher-id');
  assert.equal(created.mimeType, 'text/markdown');

  await service.uploadMaterial(
    { id: 'student-id', role: 'STUDENT' },
    { title: 'My notes' },
    file
  );
  assert.equal(created.classroomId, null);
  assert.equal(created.uploadedById, 'student-id');

  const unownedDatabase = {
    classroom: { findFirst: async () => null },
    apexMaterial: { create: async () => assert.fail('must not save unowned classroom material') }
  };
  const unownedService = createLearningDeckService(
    unownedDatabase,
    {},
    {},
    { enqueueMaterialIngestion: async () => assert.fail('must not enqueue an unowned classroom upload') }
  );
  await assert.rejects(
    unownedService.uploadMaterial(
      { id: 'teacher-id', role: 'TEACHER' },
      { title: 'Fractions', classroomId: 'foreign-classroom' },
      file
    ),
    { code: 'CLASSROOM_NOT_FOUND', status: 404 }
  );
});

test('material listings are scoped to private student uploads and enrolled classrooms', async () => {
  const filters = [];
  const service = createLearningDeckService({
    apexMaterial: {
      findMany: async ({ where }) => {
        filters.push(where);
        return [];
      }
    }
  }, {}, {});

  await service.listMaterials({ id: 'student-id', role: 'STUDENT' });
  await service.listMaterials({ id: 'teacher-id', role: 'TEACHER' });

  assert.deepEqual(filters[0], {
    OR: [
      { uploadedById: 'student-id', classroomId: null },
      { classroom: { members: { some: { studentId: 'student-id' } } } }
    ]
  });
  assert.deepEqual(filters[1], { uploadedById: 'teacher-id' });
});

test('deck generation can be queued while material indexing is pending', async () => {
  let materialQuery;
  let createdJob;
  let enqueuedJob;
  const weakTopics = [
    { id: 'topic-low', name: 'Low', subjectName: 'Math', masteryScore: 35 },
    { id: 'topic-mid', name: 'Mid', subjectName: 'Math', masteryScore: 55 },
    { id: 'topic-high', name: 'High', subjectName: 'Math', masteryScore: 75 },
    { id: 'topic-strong', name: 'Strong', subjectName: 'Math', masteryScore: 92 },
    { id: 'topic-unknown', name: 'Unknown', subjectName: 'Math', masteryScore: null }
  ];
  const database = {
    apexMaterial: {
      findFirst: async (args) => {
        materialQuery = args;
        return {
          id: 'material-id',
          title: 'Fractions notes',
          ingestionStatus: 'PENDING',
          indexedAt: null
        };
      },
      create: async () => {}
    },
    learningDeck: {
      findFirst: async () => null
    },
    learningDeckJob: {
      findFirst: async () => null,
      create: async ({ data }) => {
        createdJob = data;
        return { id: 'job-id', status: 'QUEUED', progress: 0, ...data };
      }
    }
  };
  const masteryService = { getStudentMastery: async () => ({ topics: weakTopics }) };
  const service = createLearningDeckService(
    database,
    { generate: async () => assert.fail('API request must not call Grok') },
    masteryService,
    {
      enqueueMaterialIngestion: async () => {},
      enqueueDeckGeneration: async (jobId) => { enqueuedJob = jobId; }
    },
    { get: async () => null, set: async () => {} }
  );
  const result = await service.generateStudentDeck('student-id', 'material-id');

  assert.equal(materialQuery.where.OR.length, 2);
  assert.equal(createdJob.studentId, 'student-id');
  assert.equal(createdJob.materialId, 'material-id');
  assert.deepEqual(createdJob.topics, [
    { id: 'topic-low', name: 'Low', subjectName: 'Math', masteryScore: 35 },
    { id: 'topic-mid', name: 'Mid', subjectName: 'Math', masteryScore: 55 },
    { id: 'topic-high', name: 'High', subjectName: 'Math', masteryScore: 75 }
  ]);
  assert.equal(result.cached, false);
  assert.equal(result.job.id, 'job-id');
  assert.equal(enqueuedJob, 'job-id');
});

test('source-based deck generation also queues when no weak topics are established', async () => {
  let createdJob;
  const service = createLearningDeckService(
    {
      apexMaterial: {
        findFirst: async () => ({
          id: 'material-id',
          title: 'ABAP notes',
          ingestionStatus: 'READY',
          indexedAt: new Date('2026-01-01T00:00:00Z')
        })
      },
      learningDeck: {
        findFirst: async () => null
      },
      learningDeckJob: {
        findFirst: async () => null,
        create: async ({ data }) => {
          createdJob = data;
          return { id: 'job-id', status: 'QUEUED', progress: 0, ...data };
        }
      }
    },
    { generate: async () => assert.fail('API request must not call Grok') },
    { getStudentMastery: async () => ({ topics: [{ id: 'topic-id', masteryScore: null }] }) },
    { enqueueMaterialIngestion: async () => {}, enqueueDeckGeneration: async () => {} },
    { get: async () => null, set: async () => {} }
  );
  const result = await service.generateStudentDeck('student-id', 'material-id');

  assert.deepEqual(createdJob.topics, []);
  assert.equal(result.job.status, 'QUEUED');
});

test('duplicate deck requests reuse one queued job without invoking the generator', async () => {
  let savedJob;
  const enqueued = [];
  const service = createLearningDeckService(
    {
      apexMaterial: {
        findFirst: async () => ({
          id: 'material-id',
          title: 'Notes',
          ingestionStatus: 'READY',
          indexedAt: new Date('2026-01-01T00:00:00Z')
        })
      },
      learningDeck: { findFirst: async () => null },
      learningDeckJob: {
        findFirst: async () => savedJob,
        create: async ({ data }) => {
          savedJob = { id: 'job-id', status: 'QUEUED', progress: 0, ...data };
          return savedJob;
        }
      }
    },
    { generate: async () => assert.fail('API request must not invoke Grok') },
    { getStudentMastery: async () => ({ topics: [] }) },
    {
      enqueueMaterialIngestion: async () => {},
      enqueueDeckGeneration: async (jobId) => enqueued.push(jobId)
    },
    { get: async () => null, set: async () => {} }
  );

  const first = await service.generateStudentDeck('student-id', 'material-id');
  const second = await service.generateStudentDeck('student-id', 'material-id');

  assert.equal(first.job.id, second.job.id);
  assert.deepEqual(enqueued, ['job-id']);
});

test('students can retrieve only their own saved decks', async () => {
  let deckQuery;
  const deckService = createLearningDeckService({
    learningDeck: {
      findFirst: async (args) => {
        deckQuery = args.where;
        return null;
      }
    }
  }, {}, {}, {}, { get: async () => null, set: async () => {} });
  await assert.rejects(
    deckService.getStudentDeck('student-id', 'foreign-deck-id'),
    { code: 'LEARNING_DECK_NOT_FOUND', status: 404 }
  );
  assert.deepEqual(deckQuery, { id: 'foreign-deck-id', studentId: 'student-id' });
});

test('deck job status is scoped to the requesting student', async () => {
  let jobQuery;
  const service = createLearningDeckService({
    learningDeckJob: {
      findFirst: async ({ where }) => {
        jobQuery = where;
        return null;
      }
    }
  });
  await assert.rejects(
    service.getStudentDeckJob('student-id', 'foreign-job-id'),
    { code: 'LEARNING_DECK_JOB_NOT_FOUND', status: 404 }
  );
  assert.deepEqual(jobQuery, { id: 'foreign-job-id', studentId: 'student-id' });
});

test('background deck job retrieves chunks, persists the deck, and records AI usage', async () => {
  const updates = [];
  const usage = [];
  let generationCalls = 0;
  const job = {
    id: 'job-id',
    studentId: 'student-id',
    materialId: 'material-id',
    requestFingerprint: 'fingerprint',
    topics: [],
    status: 'QUEUED',
    material: {
      id: 'material-id',
      title: 'Notes',
      uploadedById: 'student-id',
      classroomId: null,
      ingestionStatus: 'READY'
    }
  };
  const service = createLearningDeckService(
    {
      learningDeckJob: {
        findUnique: async () => job,
        update: async ({ data }) => { updates.push(data); }
      },
      learningDeck: {
        findFirst: async () => null,
        create: async ({ data }) => deckRecord({ questions: data.slides?.questions || [] })
      },
      apexAiUsage: { create: async ({ data }) => usage.push(data) }
    },
    {
      model: 'test-model',
      generate: async ({ relevantChunks }) => {
        generationCalls += 1;
        assert.deepEqual(relevantChunks, [{ content: 'Relevant notes.' }]);
        return { ...generatedDeck(), modelName: 'test-model', usage: { totalTokens: 42 } };
      }
    },
    {},
    {},
    { get: async () => null, set: async () => {} },
    {
      retrieveRelevantChunks: async ({ materialId, studentId, queries }) => {
        assert.equal(materialId, 'material-id');
        assert.equal(studentId, 'student-id');
        assert.match(queries[0], /Key ideas/);
        return [{ content: 'Relevant notes.' }];
      }
    }
  );

  const deck = await service.processDeckGenerationJob('job-id');

  assert.equal(deck.questions.length, 4);
  assert.equal(generationCalls, 1);
  assert.equal(updates.at(-1).status, 'COMPLETED');
  assert.equal(usage[0].taskType, 'DECK_GENERATION');
  assert.equal(usage[0].totalTokens, 42);
});

test('background deck generation can use source text before embeddings finish', async () => {
  const updates = [];
  let sourceRetrievalCalled = false;
  const job = {
    id: 'job-id',
    studentId: 'student-id',
    materialId: 'material-id',
    requestFingerprint: 'fingerprint',
    topics: [],
    status: 'QUEUED',
    material: {
      id: 'material-id',
      title: 'ABAP notes',
      uploadedById: 'student-id',
      classroomId: null,
      ingestionStatus: 'PROCESSING'
    }
  };
  const service = createLearningDeckService(
    {
      learningDeckJob: {
        findUnique: async () => job,
        update: async ({ data }) => { updates.push(data); }
      },
      learningDeck: {
        findFirst: async () => null,
        create: async ({ data }) => deckRecord({ questions: data.slides?.questions || [] })
      },
      apexAiUsage: { create: async () => {} }
    },
    {
      model: 'test-model',
      generate: async ({ relevantChunks }) => {
        assert.deepEqual(relevantChunks, [{ content: 'Relevant ABAP notes.' }]);
        return { ...generatedDeck(), modelName: 'test-model', usage: {} };
      }
    },
    {},
    {},
    { get: async () => null, set: async () => {} },
    {
      retrieveSourceChunks: async ({ materialId, queries }) => {
        sourceRetrievalCalled = true;
        assert.equal(materialId, 'material-id');
        assert.match(queries[0], /Key ideas/);
        return [{ content: 'Relevant ABAP notes.' }];
      },
      retrieveRelevantChunks: async () => {
        assert.fail('must not wait for embeddings when indexing is still in progress');
      }
    }
  );

  const deck = await service.processDeckGenerationJob('job-id');

  assert.equal(deck.questions.length, 4);
  assert.equal(sourceRetrievalCalled, true);
  assert.equal(updates.at(-1).status, 'COMPLETED');
});

test('students cannot generate from an inaccessible material', async () => {
  let masteryWasRead = false;
  const service = createLearningDeckService(
    { apexMaterial: { findFirst: async () => null } },
    { generate: async () => assert.fail('must not send an inaccessible file to Grok') },
    { getStudentMastery: async () => { masteryWasRead = true; return { topics: [] }; } }
  );

  await assert.rejects(
    service.generateStudentDeck('student-id', 'foreign-material-id'),
    { code: 'MATERIAL_NOT_FOUND', status: 404 }
  );
  assert.equal(masteryWasRead, false);
});
