const config = require('../config/env');

function errorHandler(error, _req, res, _next) {
  const status =
    Number.isInteger(error.status) && error.status >= 400 && error.status < 600
      ? error.status
      : 500;

  if (status >= 500) {
    console.error(JSON.stringify({
      event: 'request.error',
      requestId: _req.id,
      error: error.message
    }));
  }

  res.status(status).json({
    success: false,
    message: status >= 500 && config.nodeEnv === 'production'
      ? 'An unexpected error occurred.'
      : error.message,
    error: {
      code: error.status
        ? error.code || 'REQUEST_ERROR'
        : 'INTERNAL_SERVER_ERROR'
    }
  });
}

module.exports = errorHandler;
