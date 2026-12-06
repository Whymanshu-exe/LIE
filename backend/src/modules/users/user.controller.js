const prisma = require('../../config/prisma');
const httpError = require('../../utils/httpError');

function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    message: 'Current user retrieved.',
    data: { user: req.user }
  });
}

async function updateCurrentUser(req, res) {
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: { name: req.validated.body.name.trim() },
    select: { id: true, email: true, name: true, avatarUrl: true, role: true }
  }).catch((error) => {
    if (error.code === 'P2025') {
      throw httpError(404, 'USER_NOT_FOUND', 'User not found.');
    }
    throw error;
  });

  return res.status(200).json({
    success: true,
    message: 'Profile updated.',
    data: { user }
  });
}

module.exports = { getCurrentUser, updateCurrentUser };
