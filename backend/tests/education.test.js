const test = require('node:test');
const assert = require('node:assert/strict');
const { createEducationService } = require('../src/modules/education/education.service');

const quizFixture = {
  id: 'quiz-id',
  title: 'Fractions',
  topicId: 'topic-id',
  questions: [{
    id: 'question-id',
    orderIndex: 0,
    prompt: '1/2 + 1/2 = ?',
    options: ['1', '2'],
    correctOption: 0,
    explanation: 'The sum is one.',
    topicMappings: [{ topicId: 'topic-id' }]
  }]
};

test('student quiz lookup omits correct answers and explanations', async () => {
  let where;
  const service = createEducationService({
    quiz: {
      findFirst: async (args) => {
        where = args.where;
        return quizFixture;
      }
    }
  });

  const quiz = await service.getQuiz({ id: 'student-id', role: 'STUDENT' }, 'quiz-id');

  assert.deepEqual(where, {
    id: 'quiz-id',
    isPublished: true,
    classroom: { members: { some: { studentId: 'student-id' } } }
  });
  assert.deepEqual(quiz.questions, [{
    id: 'question-id',
    orderIndex: 0,
    prompt: '1/2 + 1/2 = ?',
    options: ['1', '2']
  }]);
});

test('quiz creation maps each question to its primary and additional owned topics', async () => {
  let topicQuery;
  let quizCreateArgs;
  const service = createEducationService({
    topic: {
      findMany: async (args) => {
        topicQuery = args;
        return [{ id: 'topic-id' }, { id: 'secondary-topic-id' }];
      }
    },
    classroom: { findFirst: async () => ({ id: 'classroom-id' }) },
    quiz: {
      create: async (args) => {
        quizCreateArgs = args;
        return { id: 'quiz-id' };
      }
    }
  });

  await service.createQuiz('teacher-id', {
    title: 'Mixed practice',
    topicId: 'topic-id',
    classroomId: 'classroom-id',
    questions: [{
      prompt: 'Question',
      options: ['A', 'B'],
      correctOption: 0,
      topicIds: ['secondary-topic-id']
    }]
  });

  assert.deepEqual(topicQuery.where, {
    id: { in: ['topic-id', 'secondary-topic-id'] },
    subject: { ownerId: 'teacher-id' }
  });
  assert.deepEqual(
    quizCreateArgs.data.questions.create[0].topicMappings.create,
    [{ topicId: 'topic-id' }, { topicId: 'secondary-topic-id' }]
  );
});

test('quiz submission computes score and returns answer feedback', async () => {
  let created;
  let evidenceRows;
  const masterySummaryQueries = [];
  const database = {
    $transaction: async (callback) => callback(database),
    quiz: {
      findFirst: async () => quizFixture
    },
    quizAttempt: {
      create: async ({ data }) => {
        created = data;
        return {
          id: 'attempt-id',
          scorePercent: data.scorePercent,
          submittedAt: new Date('2026-01-01T00:00:00Z'),
          answers: data.answers.create.map((answer) => ({
            ...answer,
            question: quizFixture.questions[0]
          }))
        };
      }
    },
    studentTopicAttempt: {
      createMany: async ({ data }) => { evidenceRows = data; }
    },
    $executeRaw: async (query) => { masterySummaryQueries.push(query); }
  };
  const service = createEducationService(database);

  const attempt = await service.submitAttempt('student-id', 'quiz-id', [{
    questionId: 'question-id',
    selectedOption: 0,
    confidence: 'HIGH'
  }]);

  assert.equal(created.scorePercent, 100);
  assert.equal(attempt.scorePercent, 100);
  assert.equal(attempt.answers[0].isCorrect, true);
  assert.equal(attempt.answers[0].explanation, 'The sum is one.');
  assert.deepEqual(evidenceRows, [{
    attemptId: 'attempt-id',
    studentId: 'student-id',
    topicId: 'topic-id',
    submittedAt: new Date('2026-01-01T00:00:00Z'),
    responseCount: 1,
    correctCount: 1
  }]);
  assert.equal(masterySummaryQueries.length, 1);
  assert.match(masterySummaryQueries[0].sql, /ON CONFLICT/);
});

test('quiz submission rejects missing answers before saving an attempt', async () => {
  let saved = false;
  const service = createEducationService({
    quiz: { findFirst: async () => quizFixture },
    quizAttempt: { create: async () => { saved = true; } }
  });

  await assert.rejects(
    service.submitAttempt('student-id', 'quiz-id', []),
    { code: 'ANSWER_COUNT_MISMATCH', status: 400 }
  );
  assert.equal(saved, false);
});
