const jwt = require('jsonwebtoken');
const config = require('../config/env');
const prisma = require('../config/prisma');

async function authenticate(req, res, next) {
  const authorization = req.get('authorization') || '';
  const [scheme, bearerToken, ...extra] = authorization.split(' ');
  const token = req.cookies?.[config.sessionCookieName] ||
    (scheme === 'Bearer' && extra.length === 0 ? bearerToken : null);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'A valid session is required.',
      error: { code: 'UNAUTHORIZED' }
    });
  }

  if (!config.jwtSecret) {
    return next(new Error('JWT_SECRET is not configured.'));
  }

  let claims;
  try {
    claims = jwt.verify(token, config.jwtSecret, {
      algorithms: ['HS256'],
      issuer: 'beyond-marks-api',
      audience: 'beyond-marks-web'
    });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({
        success: false,
        message: 'The session is invalid or expired.',
        error: { code: 'INVALID_SESSION' }
      });
    }

    return next(error);
  }

  if (
    typeof claims !== 'object' ||
    claims === null ||
    typeof claims.sub !== 'string' ||
    typeof claims.sid !== 'string'
  ) {
    return res.status(401).json({
      success: false,
      message: 'The session payload is invalid.',
      error: { code: 'INVALID_SESSION' }
    });
  }

  try {
    const session = await prisma.authSession.findUnique({
      where: { id: claims.sid },
      include: {
        user: {
          select: { id: true, email: true, name: true, avatarUrl: true, role: true }
        }
      }
    });

    if (
      !session ||
      session.userId !== claims.sub ||
      session.expiresAt <= new Date()
    ) {
      return res.status(401).json({
        success: false,
        message: 'The session is invalid or expired.',
        error: { code: 'INVALID_SESSION' }
      });
    }

    req.user = {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      avatarUrl: session.user.avatarUrl,
      role: session.user.role
    };
    req.authSessionId = session.id;
    return next();
  } catch (error) {
    return next(error);
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission.',
        error: { code: 'FORBIDDEN' }
      });
    }

    return next();
  };
}

module.exports = { authenticate, authorize };
