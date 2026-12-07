process.env.NODE_ENV = 'test';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
process.env.JWT_SECRET = 'test_secret_that_is_at_least_32_characters';
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/test';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createClassroomMaterial,
  listClassroomMaterials
} = require('../src/modules/classrooms/classroom.service');

test('teacher can share a material only with a classroom they own', async () => {
  let classroomQuery;
  let createQuery;
  const database = {
    classroom: {
      findFirst: async (args) => {
        classroomQuery = args;
        return { id: 'classroom-id' };
      }
    },
    classroomMaterial: {
      create: async (args) => {
        createQuery = args;
        return { id: 'material-id', ...args.data };
      }
    }
  };

  const material = await createClassroomMaterial(
    'classroom-id',
    'teacher-id',
    { title: 'Revision notes', description: 'Chapter 1', url: 'https://example.com/notes' },
    database
  );

  assert.deepEqual(classroomQuery.where, { id: 'classroom-id', ownerId: 'teacher-id' });
  assert.deepEqual(createQuery.data, {
    classroomId: 'classroom-id',
    sharedById: 'teacher-id',
    title: 'Revision notes',
    description: 'Chapter 1',
    url: 'https://example.com/notes'
  });
  assert.equal(material.id, 'material-id');
});

test('sharing a material with a classroom the teacher does not own returns not found', async () => {
  let created = false;
  const database = {
    classroom: { findFirst: async () => null },
    classroomMaterial: { create: async () => { created = true; } }
  };

  await assert.rejects(
    createClassroomMaterial(
      'other-classroom',
      'teacher-id',
      { title: 'Notes', url: 'https://example.com/notes' },
      database
    ),
    { code: 'CLASSROOM_NOT_FOUND', status: 404 }
  );
  assert.equal(created, false);
});

test('students can list materials only from classrooms they are enrolled in', async () => {
  let query;
  const materials = [{ id: 'material-id' }];
  const database = {
    classroomMaterial: {
      findMany: async (args) => {
        query = args;
        return materials;
      }
    }
  };

  const result = await listClassroomMaterials({ id: 'student-id', role: 'STUDENT' }, database);

  assert.deepEqual(query.where, {
    classroom: { members: { some: { studentId: 'student-id' } } }
  });
  assert.deepEqual(query.orderBy, { createdAt: 'desc' });
  assert.equal(result, materials);
});

test('teachers can list materials only from classrooms they own', async () => {
  let query;
  const database = {
    classroomMaterial: {
      findMany: async (args) => {
        query = args;
        return [];
      }
    }
  };

  await listClassroomMaterials({ id: 'teacher-id', role: 'TEACHER' }, database);

  assert.deepEqual(query.where, { classroom: { ownerId: 'teacher-id' } });
});
