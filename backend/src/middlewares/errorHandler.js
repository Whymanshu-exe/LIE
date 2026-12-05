const config = require('../config/env');

function errorHandler(error, _req, res, _next) {
  const status =
    Number.isInteger(error.status) && error.status >= 400 && error.status < 600
      ? error.status
      : 500;

  if (status >= 500) {
    console.error(error);
  }

  res.status(status).json({
    error: {
      message: status >= 500 && config.nodeEnv === 'production'
        ? 'An unexpected error occurred.'
        : error.message
    }
  });
}

module.exports = errorHandler;
