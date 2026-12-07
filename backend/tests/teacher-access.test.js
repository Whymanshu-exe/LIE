const test = require('node:test');
const assert = require('node:assert/strict');
const { requireAdmin } = require('../src/middlewares/authenticate');
const { createTeacherAccessService } = require('../src/modules/teacher-access/teacher-access.service');

test('only the configured administrator passes admin authorization', () => {
  let called = false;
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };

  requireAdmin({ user: { isAdmin: false } }, response, () => { called = true; });
  assert.equal(response.statusCode, 403);
  assert.equal(response.body.error.code, 'ADMIN_REQUIRED');
  assert.equal(called, false);

  requireAdmin({ user: { isAdmin: true } }, response, () => { called = true; });
  assert.equal(called, true);
});

test('student can submit a teacher access request only once while pending', async () => {
  const pendingRequest = { id: 'request-id', userId: 'student-id', status: 'PENDING' };
  let createCount = 0;
  const service = createTeacherAccessService({
    teacherAccessRequest: {
      findUnique: async () => pendingRequest,
      create: async () => { createCount += 1; }
    }
  });

  const request = await service.requestAccess(
    { id: 'student-id', role: 'STUDENT', isAdmin: false },
    'I teach mathematics.'
  );

  assert.equal(request.id, pendingRequest.id);
  assert.equal(createCount, 0);
});

test('admin approval changes the role and resolves the request atomically', async () => {
  const calls = [];
  let currentRequest = { id: 'request-id', userId: 'student-id', status: 'PENDING' };
  const database = {
    $transaction: async (callback) => callback({
      teacherAccessRequest: {
        findUnique: async () => currentRequest,
        updateMany: async ({ where, data }) => {
          calls.push(['request', where, data]);
          currentRequest = { ...currentRequest, ...data };
          return { count: 1 };
        }
      },
      user: {
        update: async ({ where, data }) => calls.push(['user', where, data])
      }
    })
  };
  const service = createTeacherAccessService(database);

  const resolved = await service.resolveRequest('request-id', 'admin-id', 'APPROVED');

  assert.equal(calls[0][0], 'request');
  assert.equal(calls[0][1].status, 'PENDING');
  assert.equal(calls[0][2].status, 'APPROVED');
  assert.equal(calls[0][2].resolvedBy, 'admin-id');
  assert.deepEqual(calls[1], ['user', { id: 'student-id' }, { role: 'TEACHER' }]);
  assert.equal(resolved.status, 'APPROVED');
});
