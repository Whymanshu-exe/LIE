if (process.env.NODE_ENV !== 'test') {
  require('dotenv').config();
}

const { z } = require('zod');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32).optional(),
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.5-flash-lite'),
  GEMINI_EMBEDDING_MODEL: z.string().trim().min(1).default('gemini-embedding-001'),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(45000),
  REDIS_URL: z.string().url().optional(),
  ADMIN_EMAILS: z.string().default('mishrahimanshu7372@gmail.com'),
  SESSION_TTL_SECONDS: z.coerce.number().int().min(300).max(86400).default(3600),
  TRUST_PROXY: z.enum(['true', 'false']).default('false'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100)
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const details = result.error.issues.map((issue) => issue.path.join('.')).join(', ');
  throw new Error(`Invalid environment configuration: ${details}`);
}

module.exports = {
  nodeEnv: result.data.NODE_ENV,
  port: result.data.PORT,
  frontendOrigin: result.data.FRONTEND_ORIGIN,
  databaseUrl: result.data.DATABASE_URL,
  jwtSecret: result.data.JWT_SECRET,
  googleClientId: result.data.GOOGLE_CLIENT_ID,
  geminiApiKey: result.data.GEMINI_API_KEY,
  geminiModel: result.data.GEMINI_MODEL,
  geminiEmbeddingModel: result.data.GEMINI_EMBEDDING_MODEL,
  geminiTimeoutMs: result.data.GEMINI_TIMEOUT_MS,
  redisUrl: result.data.REDIS_URL,
  adminEmails: result.data.ADMIN_EMAILS.split(',').map((email) => email.trim().toLowerCase()).filter(Boolean),
  sessionTtlSeconds: result.data.SESSION_TTL_SECONDS,
  sessionCookieName: 'beyond_marks_session',
  trustProxy: result.data.TRUST_PROXY === 'true',
  rateLimitWindowMs: result.data.RATE_LIMIT_WINDOW_MS,
  rateLimitMax: result.data.RATE_LIMIT_MAX
};
