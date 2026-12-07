process.env.NODE_ENV = 'test';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
process.env.JWT_SECRET = 'test_secret_that_is_at_least_32_characters';
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/test';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getClassroomLeaderboard,
  getClassroomPerformance
} = require('../src/modules/classrooms/classroom.service');

test('classroom leaderboard ranks only enrolled students by average published-quiz score', async () => {
  let classroomQuery;
  let groupQuery;
  const database = {
    classroom: {
      findFirst: async (args) => {
        classroomQuery = args;
        return { id: 'classroom-id', name: 'Algebra' };
      }
    },
    classroomMember: {
      findMany: async () => [
        { student: { id: 'student-z', name: 'Zara', displayName: null } },
        { student: { id: 'student-a', name: 'Alina', displayName: 'Ali' } },
        { student: { id: 'student-new', name: 'New Student', displayName: null } }
      ]
    },
    quizAttempt: {
      groupBy: async (args) => {
        groupQuery = args;
        return [
          { userId: 'student-z', _avg: { scorePercent: 90 }, _count: { _all: 1 } },
          { userId: 'student-a', _avg: { scorePercent: 90 }, _count: { _all: 2 } }
        ];
      }
    }
  };

  const result = await getClassroomLeaderboard(
    'classroom-id',
    { id: 'student-a', role: 'STUDENT' },
    database
  );

  assert.deepEqual(classroomQuery.where, {
    id: 'classroom-id',
    members: { some: { studentId: 'student-a' } }
  });
  assert.deepEqual(groupQuery.by, ['userId']);
  assert.deepEqual(groupQuery.where, {
    quiz: { classroomId: 'classroom-id', isPublished: true }
  });
  assert.deepEqual(result.entries.map(({ rank, displayName, attemptCount, averageScore, isCurrentUser }) => ({
    rank,
    displayName,
    attemptCount,
    averageScore,
    isCurrentUser
  })), [
    { rank: 1, displayName: 'Ali', attemptCount: 2, averageScore: 90, isCurrentUser: true },
    { rank: 2, displayName: 'Zara', attemptCount: 1, averageScore: 90, isCurrentUser: false },
    { rank: 3, displayName: 'New Student', attemptCount: 0, averageScore: null, isCurrentUser: false }
  ]);
});

test('classroom leaderboard rejects users outside the classroom', async () => {
  let queriedAttempts = false;
  const database = {
    classroom: { findFirst: async () => null },
    quizAttempt: { groupBy: async () => { queriedAttempts = true; return []; } }
  };

  await assert.rejects(
    getClassroomLeaderboard(
      'classroom-id',
      { id: 'outsider', role: 'STUDENT' },
      database
    ),
    { code: 'CLASSROOM_NOT_FOUND', status: 404 }
  );
  assert.equal(queriedAttempts, false);
});

test('teacher performance aggregates student and quiz scores including students with no attempts', async () => {
  let accessQuery;
  let attemptQuery;
  const database = {
    classroom: {
      findFirst: async (args) => {
        accessQuery = args;
        return { id: 'classroom-id', name: 'Algebra' };
      }
    },
    classroomMember: {
      findMany: async () => [
        { student: { id: 'student-a', name: 'Alina', displayName: 'Ali' } },
        { student: { id: 'student-b', name: 'Bea', displayName: null } }
      ]
    },
    quiz: {
      findMany: async () => [
        { id: 'quiz-one', title: 'Fractions', _count: { questions: 5 } },
        { id: 'quiz-two', title: 'Decimals', _count: { questions: 3 } }
      ]
    },
    quizAttempt: {
      groupBy: async (args) => {
        attemptQuery = args;
        return [
          {
            userId: 'student-a',
            quizId: 'quiz-one',
            _avg: { scorePercent: 80 },
            _count: { _all: 2 },
            _max: { submittedAt: new Date('2026-12-01T10:00:00Z') }
          },
          {
            userId: 'student-a',
            quizId: 'quiz-two',
            _avg: { scorePercent: 100 },
            _count: { _all: 1 },
            _max: { submittedAt: new Date('2026-12-02T10:00:00Z') }
          },
          {
            userId: 'student-b',
            quizId: 'quiz-one',
            _avg: { scorePercent: 60 },
            _count: { _all: 1 },
            _max: { submittedAt: new Date('2026-12-03T10:00:00Z') }
          }
        ];
      }
    }
  };

  const result = await getClassroomPerformance('classroom-id', 'teacher-id', database);

  assert.deepEqual(accessQuery.where, { id: 'classroom-id', ownerId: 'teacher-id' });
  assert.deepEqual(attemptQuery.where, {
    userId: { in: ['student-a', 'student-b'] },
    quiz: { classroomId: 'classroom-id', isPublished: true }
  });
  assert.deepEqual(result.summary, {
    studentCount: 2,
    quizCount: 2,
    attemptCount: 4,
    averageScore: 80
  });
  assert.deepEqual(result.students, [
    {
      studentId: 'student-a',
      displayName: 'Ali',
      attemptCount: 3,
      quizzesAttempted: 2,
      averageScore: 87,
      lastActivity: new Date('2026-12-02T10:00:00Z')
    },
    {
      studentId: 'student-b',
      displayName: 'Bea',
      attemptCount: 1,
      quizzesAttempted: 1,
      averageScore: 60,
      lastActivity: new Date('2026-12-03T10:00:00Z')
    }
  ]);
  assert.deepEqual(result.quizzes, [
    {
      id: 'quiz-one',
      title: 'Fractions',
      questionCount: 5,
      studentCount: 2,
      attemptCount: 3,
      averageScore: 73
    },
    {
      id: 'quiz-two',
      title: 'Decimals',
      questionCount: 3,
      studentCount: 1,
      attemptCount: 1,
      averageScore: 100
    }
  ]);
});

test('teacher performance rejects classrooms they do not own', async () => {
  let queriedMembers = false;
  const database = {
    classroom: { findFirst: async () => null },
    classroomMember: { findMany: async () => { queriedMembers = true; return []; } }
  };

  await assert.rejects(
    getClassroomPerformance('classroom-id', 'other-teacher', database),
    { code: 'CLASSROOM_NOT_FOUND', status: 404 }
  );
  assert.equal(queriedMembers, false);
});
