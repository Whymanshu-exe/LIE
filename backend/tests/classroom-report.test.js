process.env.NODE_ENV = 'test';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
process.env.JWT_SECRET = 'test_secret_that_is_at_least_32_characters';
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/test';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildClassroomReport } = require('../src/modules/classrooms/classroomReport');
const classroomService = require('../src/modules/classrooms/classroom.service');
const classroomController = require('../src/modules/classrooms/classroom.controller');

test('getClassroomReport maps Prisma classroom, students, and attempts and detects weak topic, misconception topic, at-risk student, and scoreDistribution', async () => {
  let accessQuery;
  let memberQuery;
  let attemptQuery;

  const database = {
    classroom: {
      findFirst: async (args) => {
        accessQuery = args;
        return { id: 'classroom-1', name: 'Physics 101' };
      }
    },
    classroomMember: {
      findMany: async (args) => {
        memberQuery = args;
        return [
          { student: { id: 's1', name: 'Aarav' } },
          { student: { id: 's2', name: 'Bianca' } },
          { student: { id: 's3', name: 'Chirag' } },
          { student: { id: 's4', name: 'Diya' } },
          { student: { id: 's5', name: 'Esha' } },
          { student: { id: 's6', name: 'Farhan' } }
        ];
      }
    },
    quizAttempt: {
      findMany: async (args) => {
        attemptQuery = args;
        return [
          {
            userId: 's1',
            scorePercent: 20,
            submittedAt: new Date('2026-12-01T10:00:00Z'),
            quiz: {
              title: 'Kinematics Basics',
              topic: { id: 'topic-kinematics', name: 'Kinematics' }
            },
            answers: [
              {
                questionId: 'q-kin-1',
                selectedOption: 1,
                isCorrect: false,
                confidence: 'LOW',
                question: { prompt: 'What is velocity?', options: ['Vector', 'Scalar'] }
              },
              {
                questionId: 'q-kin-2',
                selectedOption: 1,
                isCorrect: false,
                confidence: 'LOW',
                question: { prompt: 'Unit of acceleration?', options: ['m/s^2', 'm/s'] }
              },
              {
                questionId: 'q-kin-3',
                selectedOption: 0,
                isCorrect: true,
                confidence: 'MEDIUM',
                question: { prompt: 'Slope of x-t graph?', options: ['Velocity', 'Mass'] }
              }
            ]
          },
          {
            userId: 's6',
            scorePercent: 35,
            submittedAt: new Date('2026-12-01T11:00:00Z'),
            quiz: {
              title: 'Kinematics Basics',
              topic: { id: 'topic-kinematics', name: 'Kinematics' }
            },
            answers: [
              {
                questionId: 'q-kin-1',
                selectedOption: 1,
                isCorrect: false,
                confidence: 'LOW',
                question: { prompt: 'What is velocity?', options: ['Vector', 'Scalar'] }
              },
              {
                questionId: 'q-kin-2',
                selectedOption: 1,
                isCorrect: false,
                confidence: 'MEDIUM',
                question: { prompt: 'Unit of acceleration?', options: ['m/s^2', 'm/s'] }
              }
            ]
          },
          {
            userId: 's2',
            scorePercent: 55,
            submittedAt: new Date('2026-12-02T10:00:00Z'),
            quiz: {
              title: 'Optics Check',
              topic: { id: 'topic-optics', name: 'Optics' }
            },
            answers: [
              {
                questionId: 'q-opt-1',
                selectedOption: 1,
                isCorrect: false,
                confidence: 'HIGH',
                question: { prompt: 'Plane mirror image type?', options: ['Virtual', 'Real'] }
              },
              {
                questionId: 'q-opt-2',
                selectedOption: 1,
                isCorrect: false,
                confidence: 'HIGH',
                question: { prompt: 'Refraction occurs due to change in?', options: ['Speed', 'Frequency'] }
              },
              {
                questionId: 'q-opt-3',
                selectedOption: 0,
                isCorrect: true,
                confidence: 'MEDIUM',
                question: { prompt: 'Angle of incidence equals?', options: ['Angle of reflection', '90 deg'] }
              }
            ]
          },
          {
            userId: 's3',
            scorePercent: 80,
            submittedAt: new Date('2026-12-03T10:00:00Z'),
            quiz: {
              title: 'Optics Check',
              topic: { id: 'topic-optics', name: 'Optics' }
            },
            answers: [
              {
                questionId: 'q-opt-1',
                selectedOption: 0,
                isCorrect: true,
                confidence: 'HIGH',
                question: { prompt: 'Plane mirror image type?', options: ['Virtual', 'Real'] }
              },
              {
                questionId: 'q-opt-2',
                selectedOption: 0,
                isCorrect: true,
                confidence: 'HIGH',
                question: { prompt: 'Refraction occurs due to change in?', options: ['Speed', 'Frequency'] }
              }
            ]
          },
          {
            userId: 's4',
            scorePercent: 95,
            submittedAt: new Date('2026-12-04T10:00:00Z'),
            quiz: {
              title: 'Thermodynamics Quiz',
              topic: { id: 'topic-thermo', name: 'Thermodynamics' }
            },
            answers: [
              {
                questionId: 'q-th-1',
                selectedOption: 0,
                isCorrect: true,
                confidence: 'HIGH',
                question: { prompt: 'First law conserves?', options: ['Energy', 'Entropy'] }
              }
            ]
          }
        ];
      }
    }
  };

  const report = await classroomService.getClassroomReport('classroom-1', 'teacher-1', database);

  assert.deepEqual(accessQuery.where, { id: 'classroom-1', ownerId: 'teacher-1' });
  assert.deepEqual(memberQuery.where, { classroomId: 'classroom-1' });
  assert.deepEqual(attemptQuery.where, { quiz: { classroomId: 'classroom-1' } });

  assert.deepEqual(report.classroom, { id: 'classroom-1', name: 'Physics 101' });
  assert.deepEqual(report.overview, {
    students: 6,
    participated: 5,
    participationRate: 83,
    classAverage: 57
  });

  // Weak topic: Kinematics (1/5 correct = 20% < 50%)
  const weakTopic = report.topics.find((t) => t.topicId === 'topic-kinematics');
  assert.equal(weakTopic.accuracy, 20);
  assert.equal(weakTopic.level, 'WEAK');
  assert.ok(
    report.findings.some((f) => f.severity === 'HIGH' && f.title === 'Class is struggling with Kinematics')
  );

  // Confident-wrong misconception topic: Optics (2/5 wrong with HIGH confidence = 40% >= 25%)
  const misconceptionTopic = report.topics.find((t) => t.topicId === 'topic-optics');
  assert.equal(misconceptionTopic.accuracy, 60);
  assert.equal(misconceptionTopic.level, 'DEVELOPING');
  assert.equal(misconceptionTopic.confidentWrong, 2);
  assert.equal(misconceptionTopic.confidentWrongRate, 40);
  assert.ok(
    report.findings.some((f) => f.severity === 'HIGH' && f.title === 'Possible shared misconception in Optics')
  );

  // At-risk student with no attempts: Esha
  const noAttemptStudent = report.students.find((s) => s.id === 's5');
  assert.equal(noAttemptStudent.attempts, 0);
  assert.equal(noAttemptStudent.avgScore, null);
  assert.equal(noAttemptStudent.atRisk, true);
  assert.ok(noAttemptStudent.reasons.includes('No quiz attempts yet'));

  // Score distribution across all 5 buckets (excludes student with no attempts)
  assert.deepEqual(report.scoreDistribution, [
    { range: '0-20', count: 1 },
    { range: '21-40', count: 1 },
    { range: '41-60', count: 1 },
    { range: '61-80', count: 1 },
    { range: '81-100', count: 1 }
  ]);
});

test('getClassroomReport rejects classrooms the teacher does not own with 404', async () => {
  let queriedMembers = false;
  let queriedAttempts = false;
  const database = {
    classroom: { findFirst: async () => null },
    classroomMember: {
      findMany: async () => {
        queriedMembers = true;
        return [];
      }
    },
    quizAttempt: {
      findMany: async () => {
        queriedAttempts = true;
        return [];
      }
    }
  };

  await assert.rejects(
    classroomService.getClassroomReport('classroom-1', 'other-teacher', database),
    { code: 'CLASSROOM_NOT_FOUND', status: 404 }
  );
  assert.equal(queriedMembers, false);
  assert.equal(queriedAttempts, false);
});

test('getClassroomReport controller returns standard { success, message, data } envelope', async (t) => {
  const fakeReport = buildClassroomReport({
    classroom: { id: 'classroom-1', name: 'Physics 101' },
    students: [{ id: 's1', name: 'Aarav' }],
    attempts: []
  });

  t.mock.method(classroomService, 'getClassroomReport', async (classroomId, teacherId) => {
    assert.equal(classroomId, 'classroom-1');
    assert.equal(teacherId, 'teacher-1');
    return fakeReport;
  });

  const req = {
    validated: { params: { classroomId: 'classroom-1' } },
    user: { id: 'teacher-1' }
  };
  const res = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };

  await classroomController.getClassroomReport(req, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {
    success: true,
    message: 'Classroom report retrieved.',
    data: fakeReport
  });
});
