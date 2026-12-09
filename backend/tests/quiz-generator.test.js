const test = require('node:test');
const assert = require('node:assert/strict');
const { createTeacherQuizGenerator } = require('../src/modules/education/quiz.generator');
const { createEducationService } = require('../src/modules/education/education.service');

function buildMockQuestions(count, offset = 0) {
  return Array.from({ length: count }, (_, index) => {
    const number = offset + index + 1;
    return {
      prompt: `Sample question ${number}?`,
      options: ['Choice A', 'Choice B', 'Choice C', 'Choice D'],
      correctOption: number % 4,
      explanation: `Explanation for question ${number}.`
    };
  });
}

test('teacher quiz generator requests exact subject, difficulty, and MCQ count', async () => {
  let capturedRequest;
  const generator = createTeacherQuizGenerator({
    apiKey: 'test-key',
    model: 'gemini-2.0-flash',
    fetchImpl: async (url, options) => {
      capturedRequest = { url, headers: options.headers, body: JSON.parse(options.body) };
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  title: 'Algebra Basics',
                  questions: buildMockQuestions(3)
                })
              }]
            }
          }]
        })
      };
    }
  });

  const result = await generator.generate({
    subjectName: 'Mathematics',
    difficulty: 'EASY',
    questionCount: 3
  });

  assert.equal(result.title, 'Algebra Basics');
  assert.equal(result.subjectName, 'Mathematics');
  assert.equal(result.difficulty, 'EASY');
  assert.equal(result.questions.length, 3);
  assert.match(capturedRequest.url, /generativelanguage\.googleapis\.com/);
  assert.equal(capturedRequest.headers['x-goog-api-key'], 'test-key');
  const promptText = capturedRequest.body.contents[0].parts[0].text;
  assert.match(promptText, /Generate exactly 3 multiple-choice quiz question/);
  assert.match(promptText, /Mathematics/);
  assert.match(promptText, /Difficulty level: EASY/);
});

test('teacher quiz generator batches requests when more than 10 MCQs are requested', async () => {
  const promptTexts = [];
  const generator = createTeacherQuizGenerator({
    apiKey: 'test-key',
    model: 'gemini-2.0-flash',
    fetchImpl: async (_url, options) => {
      const body = JSON.parse(options.body);
      const prompt = body.contents[0].parts[0].text;
      promptTexts.push(prompt);
      const batch = promptTexts.length === 1 ? buildMockQuestions(10, 0) : buildMockQuestions(2, 10);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  title: promptTexts.length === 1 ? 'Advanced Physics' : 'Batch 2',
                  questions: batch
                })
              }]
            }
          }]
        })
      };
    }
  });

  const result = await generator.generate({
    subjectName: 'Physics',
    difficulty: 'HARD',
    questionCount: 12
  });

  assert.equal(promptTexts.length, 2);
  assert.equal(result.title, 'Advanced Physics');
  assert.equal(result.questions.length, 12);
  assert.match(promptTexts[0], /Generate exactly 10 multiple-choice quiz question/);
  assert.match(promptTexts[1], /Generate exactly 2 multiple-choice quiz question/);
  assert.match(promptTexts[1], /Sample question 1\?/);
});

test('teacher quiz generator fails explicitly when unconfigured or response is malformed', async () => {
  const unconfigured = createTeacherQuizGenerator({ apiKey: '' });
  await assert.rejects(
    unconfigured.generate({ subjectName: 'Biology', difficulty: 'MEDIUM', questionCount: 5 }),
    { code: 'GEMINI_NOT_CONFIGURED', status: 503 }
  );

  const malformed = createTeacherQuizGenerator({
    apiKey: 'test-key',
    model: 'gemini-2.0-flash',
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '{"title":"Broken"}' }] } }]
      })
    })
  });
  await assert.rejects(
    malformed.generate({ subjectName: 'Biology', difficulty: 'MEDIUM', questionCount: 2 }),
    { code: 'INVALID_GENERATION_RESPONSE', status: 502 }
  );
});

test('education service generateQuiz resolves owned subjectId or uses subjectName', async () => {
  const calls = [];
  const service = createEducationService({
    subject: {
      findFirst: async ({ where }) => (
        where.id === 'subject-1' && where.ownerId === 'teacher-1'
          ? { id: 'subject-1', name: 'Computer Science' }
          : null
      )
    }
  }, {
    quizGenerator: {
      generate: async (args) => {
        calls.push(args);
        return {
          title: `${args.subjectName} Quiz`,
          subjectName: args.subjectName,
          difficulty: args.difficulty,
          questions: buildMockQuestions(args.questionCount)
        };
      }
    }
  });

  const byId = await service.generateQuiz('teacher-1', {
    subjectId: 'subject-1',
    difficulty: 'MEDIUM',
    questionCount: 4
  });
  assert.equal(byId.subjectName, 'Computer Science');
  assert.equal(byId.questions.length, 4);

  const byName = await service.generateQuiz('teacher-1', {
    subjectName: 'World History',
    difficulty: 'HARD',
    questionCount: 2
  });
  assert.equal(byName.subjectName, 'World History');
  assert.equal(byName.questions.length, 2);

  await assert.rejects(
    service.generateQuiz('teacher-1', {
      subjectId: 'missing-subject',
      difficulty: 'EASY',
      questionCount: 3
    }),
    { code: 'SUBJECT_NOT_FOUND', status: 404 }
  );

  await assert.rejects(
    service.generateQuiz('teacher-1', {
      difficulty: 'EASY',
      questionCount: 3
    }),
    { code: 'SUBJECT_REQUIRED', status: 400 }
  );

  assert.equal(calls.length, 2);
});
