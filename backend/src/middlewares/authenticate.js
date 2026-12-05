const jwt = require('jsonwebtoken');
const config = require('../config/env');

function authenticate(req, res, next) {
  const authorization = req.get('authorization') || '';
  const [scheme, token, ...extra] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token || extra.length > 0) {
    return res.status(401).json({ error: { message: 'A bearer token is required.' } });
  }

  if (!config.jwtSecret) {
    const error = new Error('JWT_SECRET is not configured.');
    error.status = 500;
    return next(error);
  }

  try {
    const claims = jwt.verify(token, config.jwtSecret);
    if (
      typeof claims !== 'object' ||
      claims === null ||
      typeof claims.sub !== 'string' ||
      typeof claims.role !== 'string'
    ) {
      return res.status(401).json({ error: { message: 'The token payload is invalid.' } });
    }

    req.user = { id: claims.sub, role: claims.role };
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: { message: 'The token is invalid or expired.' } });
    }

    return next(error);
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: { message: 'You do not have permission.' } });
    }

    return next();
  };
}

module.exports = { authenticate, authorize };