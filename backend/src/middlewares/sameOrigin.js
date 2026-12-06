const config = require('../config/env');

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

function sameOrigin(req, res, next) {
  const origin = req.get('origin');
  if (!safeMethods.has(req.method) && origin && origin !== config.frontendOrigin) {
    return res.status(403).json({
      success: false,
      message: 'Requests from this origin are not allowed.',
      error: { code: 'ORIGIN_NOT_ALLOWED' }
    });
  }

  return next();
}

module.exports = sameOrigin;
