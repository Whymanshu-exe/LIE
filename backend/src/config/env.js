require('dotenv').config();

const { z } = require('zod');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(32).optional()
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
  jwtSecret: result.data.JWT_SECRET
};
