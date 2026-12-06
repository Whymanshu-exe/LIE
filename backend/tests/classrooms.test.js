process.env.NODE_ENV = 'test';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
process.env.JWT_SECRET = 'test_secret_that_is_at_least_32_characters';
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/test';

const test = require('node:test');
const assert = require('node:assert/strict');
const { getClassroom } = require('../src/modules/classrooms/classroom.service');

test('teacher classroom lookup is constrained to their own classrooms', async () => {
  let where;
  const database = {
    classroom: {
      findFirst: async (args) => {
        where = args.where;
        return null;
      }
    }
  };

  await assert.rejects(
    getClassroom('classroom-id', { id: 'teacher-id', role: 'TEACHER' }, database),
    { code: 'CLASSROOM_NOT_FOUND', status: 404 }
  );
  assert.deepEqual(where, { id: 'classroom-id', ownerId: 'teacher-id' });
});

test('student classroom lookup is constrained to their memberships', async () => {
  let where;
  const database = {
    classroom: {
      findFirst: async (args) => {
        where = args.where;
        return null;
      }
    }
  };

  await assert.rejects(
    getClassroom('classroom-id', { id: 'student-id', role: 'STUDENT' }, database),
    { code: 'CLASSROOM_NOT_FOUND', status: 404 }
  );
  assert.deepEqual(where, {
    id: 'classroom-id',
    members: { some: { studentId: 'student-id' } }
  });
});
