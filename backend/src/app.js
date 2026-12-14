const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { randomUUID } = require('node:crypto');
const config = require('./config/env');
const healthRoutes = require('./modules/health/health.routes');
const authRoutes = require('./modules/auth/auth.routes');
const classroomRoutes = require('./modules/classrooms/classroom.routes');
const userRoutes = require('./modules/users/user.routes');
const teacherAccessRoutes = require('./modules/teacher-access/teacher-access.routes');
const educationRoutes = require('./modules/education/education.routes');
const apexRoutes = require('./modules/apex/apex.routes');
const badgeRoutes = require('./modules/badges/badge.routes');
const notFound = require('./middlewares/notFound');
const errorHandler = require('./middlewares/errorHandler');
const sameOrigin = require('./middlewares/sameOrigin');

const app = express();

app.disable('x-powered-by');
if (config.trustProxy) app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({
  origin: config.frontendOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
app.use(cookieParser());

app.use((req, res, next) => {
  req.id = randomUUID();
  res.setHeader('X-Request-ID', req.id);

  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    console.log(JSON.stringify({
      requestId: req.id,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Number(durationMs.toFixed(2))
    }));
  });
  next();
});

app.use(sameOrigin);

app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'LIE API',
    data: {
      health: '/api/v1/health',
      frontend: config.frontendOrigin
    }
  });
});

app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/classrooms', classroomRoutes);
app.use('/api/v1/teacher-access', teacherAccessRoutes);
app.use('/api/v1/education', educationRoutes);
app.use('/api/v1/apex', apexRoutes);
app.use('/api/v1/badges', badgeRoutes);

// Backward-compatible routes for the existing frontend during migration.
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;