const config = require('../../config/env');
const authService = require('./auth.service');

function getUserResponse(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    role: user.role
  };
}

async function loginWithGoogle(req, res) {
  const { user, sessionToken, expiresAt } = await authService.authenticateWithGoogle(
    req.validated.body.credential
  );
  const maxAge = Math.max(0, expiresAt.getTime() - Date.now());

  res.cookie(config.sessionCookieName, sessionToken, {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge
  });

  return res.status(200).json({
    success: true,
    message: 'Signed in with Google.',
    data: { user: getUserResponse(user) }
  });
}

function getCurrentUser(req, res) {
  res.status(200).json({
    success: true,
    message: 'Current user retrieved.',
    data: { user: getUserResponse(req.user) }
  });
}

async function logout(req, res) {
  await authService.revokeSession(req.authSessionId, req.user.id);
  res.clearCookie(config.sessionCookieName, {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/'
  });

  return res.status(200).json({
    success: true,
    message: 'Signed out.',
    data: {}
  });
}

module.exports = { getCurrentUser, loginWithGoogle, logout };
