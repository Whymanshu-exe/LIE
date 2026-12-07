const prisma = require('../../config/prisma');
const httpError = require('../../utils/httpError');

function createTeacherAccessService(database = prisma) {
  async function getRequest(user) {
    if (user.role === 'TEACHER') return null;
    return database.teacherAccessRequest.findUnique({
      where: { userId: user.id },
      select: { id: true, status: true, message: true, createdAt: true, resolvedAt: true }
    });
  }

  async function requestAccess(user, message) {
    if (user.role === 'TEACHER') {
      throw httpError(409, 'ALREADY_TEACHER', 'Your account already has teacher access.');
    }
    if (user.isAdmin) {
      throw httpError(409, 'ADMIN_ACCOUNT', 'Administrator accounts do not need to request teacher access.');
    }

    const existing = await database.teacherAccessRequest.findUnique({
      where: { userId: user.id }
    });
    if (existing?.status === 'PENDING') return existing;
    if (existing?.status === 'APPROVED') {
      throw httpError(409, 'ALREADY_APPROVED', 'This teacher access request was already approved.');
    }

    if (existing) {
      return database.teacherAccessRequest.update({
        where: { id: existing.id },
        data: {
          status: 'PENDING',
          message: message || null,
          resolvedAt: null,
          resolvedBy: null
        }
      });
    }

    try {
      return await database.teacherAccessRequest.create({
        data: { userId: user.id, message: message || null }
      });
    } catch (error) {
      if (error.code !== 'P2002') throw error;
      return database.teacherAccessRequest.findUnique({ where: { userId: user.id } });
    }
  }

  async function listRequests(status = 'PENDING') {
    return database.teacherAccessRequest.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'asc' },
      include: {
        user: { select: { id: true, email: true, name: true, avatarUrl: true } }
      }
    });
  }

  async function resolveRequest(requestId, adminId, decision) {
    return database.$transaction(async (transaction) => {
      const request = await transaction.teacherAccessRequest.findUnique({
        where: { id: requestId },
        select: { userId: true }
      });
      if (!request) {
        throw httpError(404, 'TEACHER_REQUEST_NOT_FOUND', 'Teacher access request not found.');
      }

      const resolvedAt = new Date();
      const result = await transaction.teacherAccessRequest.updateMany({
        where: { id: requestId, status: 'PENDING' },
        data: { status: decision, resolvedAt, resolvedBy: adminId }
      });
      if (result.count === 0) {
        throw httpError(409, 'TEACHER_REQUEST_RESOLVED', 'This teacher access request has already been resolved.');
      }

      if (decision === 'APPROVED') {
        await transaction.user.update({
          where: { id: request.userId },
          data: { role: 'TEACHER' }
        });
      }

      return transaction.teacherAccessRequest.findUnique({
        where: { id: requestId },
        include: {
          user: { select: { id: true, email: true, name: true, avatarUrl: true, role: true } }
        }
      });
    });
  }

  return { getRequest, listRequests, requestAccess, resolveRequest };
}

module.exports = { ...createTeacherAccessService(), createTeacherAccessService };
