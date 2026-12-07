process.env.NODE_ENV = 'test';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
process.env.JWT_SECRET = 'test_secret_that_is_at_least_32_characters';
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/test';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { z } = require('zod');
const app = require('../src/app');
const validate = require('../src/middlewares/validate');

test('backend root identifies the API and health route', async () => {
  const response = await request(app).get('/');

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.health, '/api/v1/health');
});

test('v1 health reports an unavailable test database', async () => {
  const response = await request(app).get('/api/v1/health');

  assert.equal(response.status, 503);
  assert.equal(response.body.success, false);
  assert.equal(response.body.data.database, 'disconnected');
  assert.equal(response.headers['x-request-id'].length > 0, true);
});

test('legacy health route remains available', async () => {
  const response = await request(app).get('/api/health');

  assert.equal(response.status, 503);
  assert.equal(response.body.data.status, 'degraded');
});

test('unknown routes use the standard error response', async () => {
  const response = await request(app).get('/api/v1/unknown');

  assert.equal(response.status, 404);
  assert.deepEqual(response.body.error, { code: 'NOT_FOUND' });
});

test('validation middleware rejects invalid request data', () => {
  const middleware = validate(z.object({
    body: z.object({ name: z.string().min(1) }),
    params: z.object({}),
    query: z.object({})
  }));
  const req = { body: {}, params: {}, query: {} };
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
  let nextCalled = false;

  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});

test('validation middleware treats an omitted GET body as an empty object', () => {
  const middleware = validate(z.object({
    body: z.object({}),
    params: z.object({}),
    query: z.object({ status: z.enum(['PENDING', 'APPROVED']).optional() })
  }));
  const req = { params: {}, query: { status: 'PENDING' } };
  const res = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
  let nextCalled = false;

  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.deepEqual(req.validated, {
    body: {},
    params: {},
    query: { status: 'PENDING' }
  });
});
