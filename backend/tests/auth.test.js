process.env.NODE_ENV = 'test';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
process.env.JWT_SECRET = 'test_secret_that_is_at_least_32_characters';
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/test';
delete process.env.GOOGLE_CLIENT_ID;

const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../src/app');
const { authorize } = require('../src/middlewares/authenticate');
const { createAuthService } = require('../src/modules/auth/auth.service');

const settings = {
  jwtSecret: 'test_secret_that_is_at_least_32_characters',
  sessionTtlSeconds: 3600
};

function fakeDatabase({ existingGoogleUser = null, emailOwner = null } = {}) {
  const calls = { createdUser: null, createdSession: null };
  const user = {
    findUnique: async ({ where }) => (
      where.googleSub ? existingGoogleUser : emailOwner
    ),
    create: async ({ data }) => {
      calls.createdUser = data;
      return { id: 'user-id', ...data };
    },
    update: async ({ data }) => ({ id: 'user-id', role: 'TEACHER', ...data })
  };
  const authSession = {
    create: async ({ data }) => {
      calls.createdSession = data;
      return { id: 'session-id', ...data };
    },
    deleteMany: async ({ where }) => {
      calls.revokedSession = where;
      return { count: 1 };
    }
  };

  return { database: { user, authSession }, calls };
}

test('Google sign-in creates a student session and signs a scoped JWT', async () => {
  const { database, calls } = fakeDatabase();
  const service = createAuthService({
    database,
    settings,
    verifyCredential: async () => ({
      googleSub: 'google-subject',
      email: 'student@example.com',
      name: 'Student Example',
      avatarUrl: null
    })
  });

  const result = await service.authenticateWithGoogle('verified-id-token');
  const claims = jwt.verify(result.sessionToken, settings.jwtSecret, {
    issuer: 'beyond-marks-api',
    audience: 'beyond-marks-web'
  });

  assert.equal(calls.createdUser.role, 'STUDENT');
  assert.equal(result.user.role, 'STUDENT');
  assert.equal(claims.sub, 'user-id');
  assert.equal(claims.sid, 'session-id');
  assert.ok(calls.createdSession.expiresAt > new Date());
});

test('Google sign-in does not replace an account with the same email', async () => {
  const { database } = fakeDatabase({
    emailOwner: { id: 'existing-id', email: 'student@example.com', googleSub: 'different-sub' }
  });
  const service = createAuthService({
    database,
    settings,
    verifyCredential: async () => ({
      googleSub: 'new-subject',
      email: 'student@example.com',
      name: 'Student Example',
      avatarUrl: null
    })
  });

  await assert.rejects(
    service.authenticateWithGoogle('verified-id-token'),
    { code: 'ACCOUNT_LINK_REQUIRED', status: 409 }
  );
});

test('Google login validates the credential request body', async () => {
  const response = await request(app)
    .post('/api/v1/auth/google')
    .send({});

  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('Google login fails explicitly until the client ID is configured', async () => {
  const response = await request(app)
    .post('/api/v1/auth/google')
    .send({ credential: 'not-a-real-token' });

  assert.equal(response.status, 503);
  assert.equal(response.body.error.code, 'GOOGLE_AUTH_NOT_CONFIGURED');
});

test('protected identity, classroom, education, and APEX routes reject unauthenticated requests', async () => {
  const [
    identity,
    profile,
    classrooms,
    summary,
    teacherRequests,
    mastery,
    knowledgeGraph,
    materials,
    decks
  ] = await Promise.all([
    request(app).get('/api/v1/users/me'),
    request(app).patch('/api/v1/users/me/profile').send({
      displayName: 'Student',
      profileAvatar: 'avatar-1',
      grade: 10,
      subjects: ['Science']
    }),
    request(app).get('/api/v1/classrooms'),
    request(app).get('/api/v1/education/summary'),
    request(app).get('/api/v1/teacher-access/requests'),
    request(app).get('/api/v1/apex/student/mastery'),
    request(app).get('/api/v1/apex/student/knowledge-graph'),
    request(app).get('/api/v1/apex/materials'),
    request(app).get('/api/v1/apex/student/decks')
  ]);

  assert.equal(identity.status, 401);
  assert.equal(profile.status, 401);
  assert.equal(classrooms.status, 401);
  assert.equal(summary.status, 401);
  assert.equal(teacherRequests.status, 401);
  assert.equal(mastery.status, 401);
  assert.equal(knowledgeGraph.status, 401);
  assert.equal(materials.status, 401);
  assert.equal(decks.status, 401);
});

test('mutating requests reject an unexpected browser origin', async () => {
  const response = await request(app)
    .post('/api/v1/auth/google')
    .set('Origin', 'https://unexpected.example')
    .send({ credential: 'test-token' });

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, 'ORIGIN_NOT_ALLOWED');
});

test('teacher authorization rejects a student role', () => {
  const middleware = authorize('TEACHER');
  const req = { user: { id: 'student-id', role: 'STUDENT' } };
  const res = {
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

  middleware(req, res, () => assert.fail('student must not be authorized as a teacher'));

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.error.code, 'FORBIDDEN');
});
