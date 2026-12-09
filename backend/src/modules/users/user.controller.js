const prisma = require('../../config/prisma');
const httpError = require('../../utils/httpError');
const { getUserProfile } = require('./profile');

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

async function updateStudentProfile(req, res) {
  const { displayName, profileAvatar, grade, subjects } = req.validated.body;
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: {
      displayName,
      profileAvatar,
      ...(grade !== undefined ? { grade } : {}),
      interestedSubjects: subjects
    },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      displayName: true,
      profileAvatar: true,
      grade: true,
      interestedSubjects: true,
      role: true
    }
  });

  return res.status(200).json({
    success: true,
    message: 'Student profile saved.',
    data: {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        role: user.role,
        ...getUserProfile(user),
        isAdmin: req.user.isAdmin
      }
    }
  });
}

module.exports = { getCurrentUser, updateCurrentUser, updateStudentProfile };
