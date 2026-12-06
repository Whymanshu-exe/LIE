const prisma = require('../config/prisma');
const config = require('../config/env');

async function getHealth(_req, res) {
  if (!config.databaseUrl) {
    return res.status(503).json({
      success: false,
      message: 'Database is not configured.',
      data: {
        status: 'degraded',
        database: 'not_configured'
      },
      error: { code: 'DATABASE_NOT_CONFIGURED' }
    });
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.status(200).json({
      success: true,
      message: 'Service is healthy.',
      data: {
        status: 'ok',
        database: 'connected'
      }
    });
  } catch (error) {
    console.error(JSON.stringify({
      event: 'health.database_failure',
      error: error.message
    }));
    return res.status(503).json({
      success: false,
      message: 'Database is unavailable.',
      data: {
        status: 'degraded',
        database: 'disconnected'
      },
      error: { code: 'DATABASE_UNAVAILABLE' }
    });
  }
}

module.exports = { getHealth };
