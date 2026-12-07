const test = require('node:test');
const assert = require('node:assert/strict');
const { createEducationService } = require('../src/modules/education/education.service');

const quizFixture = {
  id: 'quiz-id',
  title: 'Fractions',
  questions: [{
    id: 'question-id',
    orderIndex: 0,
    prompt: '1/2 + 1/2 = ?',
    options: ['1', '2'],
    correctOption: 0,
    explanation: 'The sum is one.'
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

test('quiz submission computes score and returns answer feedback', async () => {
  let created;
  const service = createEducationService({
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
    }
  });

  const attempt = await service.submitAttempt('student-id', 'quiz-id', [{
    questionId: 'question-id',
    selectedOption: 0,
    confidence: 'HIGH'
  }]);

  assert.equal(created.scorePercent, 100);
  assert.equal(attempt.scorePercent, 100);
  assert.equal(attempt.answers[0].isCorrect, true);
  assert.equal(attempt.answers[0].explanation, 'The sum is one.');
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
