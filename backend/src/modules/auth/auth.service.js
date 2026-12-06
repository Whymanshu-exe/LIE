const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const config = require('../../config/env');
const prisma = require('../../config/prisma');
const httpError = require('../../utils/httpError');

const googleClient = new OAuth2Client();

async function verifyGoogleCredential(credential) {
  if (!config.googleClientId) {
    throw httpError(503, 'GOOGLE_AUTH_NOT_CONFIGURED', 'Google sign-in is not configured.');
  }

  let ticket;
  try {
    ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: config.googleClientId
    });
  } catch {
    throw httpError(401, 'INVALID_GOOGLE_CREDENTIAL', 'The Google credential is invalid or expired.');
  }

  const payload = ticket.getPayload();
  if (
    !payload ||
    typeof payload.sub !== 'string' ||
    typeof payload.email !== 'string' ||
    payload.email_verified !== true ||
    typeof payload.name !== 'string'
  ) {
    throw httpError(401, 'UNVERIFIED_GOOGLE_ACCOUNT', 'A verified Google account is required.');
  }

  return {
    googleSub: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: payload.name.trim().slice(0, 160),
    avatarUrl: typeof payload.picture === 'string' ? payload.picture : null
  };
}

function createAuthService({
  database = prisma,
  verifyCredential = verifyGoogleCredential,
  settings = config,
  token = jwt
} = {}) {
  async function authenticateWithGoogle(credential) {
    if (!settings.jwtSecret) {
      throw httpError(503, 'AUTH_NOT_CONFIGURED', 'Authentication is not configured.');
    }

    const identity = await verifyCredential(credential);
    let user = await database.user.findUnique({
      where: { googleSub: identity.googleSub }
    });

    if (!user) {
      const emailOwner = await database.user.findUnique({
        where: { email: identity.email }
      });

      if (emailOwner) {
        throw httpError(
          409,
          'ACCOUNT_LINK_REQUIRED',
          'This email is already associated with another account. Contact an administrator.'
        );
      }

      try {
        user = await database.user.create({
          data: {
            googleSub: identity.googleSub,
            email: identity.email,
            name: identity.name,
            avatarUrl: identity.avatarUrl,
            role: 'STUDENT'
          }
        });
      } catch (error) {
        if (error.code !== 'P2002') throw error;
        user = await database.user.findUnique({
          where: { googleSub: identity.googleSub }
        });
        if (!user) {
          throw httpError(409, 'ACCOUNT_CONFLICT', 'The Google account could not be linked safely.');
        }
      }
    } else {
      user = await database.user.update({
        where: { id: user.id },
        data: {
          email: identity.email,
          name: identity.name,
          avatarUrl: identity.avatarUrl
        }
      });
    }

    const expiresAt = new Date(Date.now() + settings.sessionTtlSeconds * 1000);
    const session = await database.authSession.create({
      data: { userId: user.id, expiresAt }
    });
    const sessionToken = token.sign(
      { sid: session.id },
      settings.jwtSecret,
      {
        algorithm: 'HS256',
        subject: user.id,
        issuer: 'beyond-marks-api',
        audience: 'beyond-marks-web',
        expiresIn: settings.sessionTtlSeconds
      }
    );

    return { user, sessionToken, expiresAt };
  }

  async function revokeSession(sessionId, userId) {
    await database.authSession.deleteMany({
      where: { id: sessionId, userId }
    });
  }

  return { authenticateWithGoogle, revokeSession };
}

module.exports = {
  ...createAuthService(),
  createAuthService,
  verifyGoogleCredential
};
