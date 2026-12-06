const prisma = require('../../config/prisma');
const httpError = require('../../utils/httpError');

function classroomAccessWhere(classroomId, user) {
  if (user.role === 'TEACHER') {
    return { id: classroomId, ownerId: user.id };
  }

  return {
    id: classroomId,
    members: { some: { studentId: user.id } }
  };
}

async function listClassrooms(user) {
  const where = user.role === 'TEACHER'
    ? { ownerId: user.id }
    : { members: { some: { studentId: user.id } } };

  return prisma.classroom.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      _count: { select: { members: true } },
      owner: { select: { id: true, name: true, email: true } }
    }
  });
}

async function getClassroom(classroomId, user, database = prisma) {
  const classroom = await database.classroom.findFirst({
    where: classroomAccessWhere(classroomId, user),
    include: {
      _count: { select: { members: true } },
      owner: { select: { id: true, name: true, email: true } }
    }
  });

  if (!classroom) {
    throw httpError(404, 'CLASSROOM_NOT_FOUND', 'Classroom not found.');
  }

  return classroom;
}

async function createClassroom(ownerId, data) {
  return prisma.classroom.create({
    data: {
      ownerId,
      name: data.name.trim(),
      description: data.description?.trim() || null
    }
  });
}

async function updateClassroom(classroomId, ownerId, data) {
  const owned = await prisma.classroom.findFirst({
    where: { id: classroomId, ownerId },
    select: { id: true }
  });
  if (!owned) {
    throw httpError(404, 'CLASSROOM_NOT_FOUND', 'Classroom not found.');
  }

  return prisma.classroom.update({
    where: { id: classroomId },
    data: {
      ...(data.name !== undefined && { name: data.name.trim() }),
      ...(data.description !== undefined && { description: data.description?.trim() || null })
    }
  });
}

async function deleteClassroom(classroomId, ownerId) {
  const result = await prisma.classroom.deleteMany({
    where: { id: classroomId, ownerId }
  });
  if (result.count === 0) {
    throw httpError(404, 'CLASSROOM_NOT_FOUND', 'Classroom not found.');
  }
}

async function enrollStudent(classroomId, ownerId, email) {
  const owned = await prisma.classroom.findFirst({
    where: { id: classroomId, ownerId },
    select: { id: true }
  });
  if (!owned) {
    throw httpError(404, 'CLASSROOM_NOT_FOUND', 'Classroom not found.');
  }

  const student = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, email: true, name: true, role: true, avatarUrl: true }
  });
  if (!student) {
    throw httpError(404, 'STUDENT_NOT_FOUND', 'No registered account was found for that email.');
  }
  if (student.role !== 'STUDENT') {
    throw httpError(409, 'USER_NOT_A_STUDENT', 'Only student accounts can be enrolled.');
  }

  try {
    return await prisma.classroomMember.create({
      data: { classroomId, studentId: student.id },
      include: {
        student: {
          select: { id: true, email: true, name: true, avatarUrl: true, role: true }
        }
      }
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw httpError(409, 'STUDENT_ALREADY_ENROLLED', 'That student is already enrolled.');
    }
    throw error;
  }
}

async function listStudents(classroomId, ownerId) {
  const owned = await prisma.classroom.findFirst({
    where: { id: classroomId, ownerId },
    select: { id: true }
  });
  if (!owned) {
    throw httpError(404, 'CLASSROOM_NOT_FOUND', 'Classroom not found.');
  }

  const memberships = await prisma.classroomMember.findMany({
    where: { classroomId },
    orderBy: { joinedAt: 'asc' },
    include: {
      student: {
        select: { id: true, email: true, name: true, avatarUrl: true, role: true }
      }
    }
  });

  return memberships.map(({ student, joinedAt }) => ({ ...student, joinedAt }));
}

async function removeStudent(classroomId, ownerId, studentId) {
  const owned = await prisma.classroom.findFirst({
    where: { id: classroomId, ownerId },
    select: { id: true }
  });
  if (!owned) {
    throw httpError(404, 'CLASSROOM_NOT_FOUND', 'Classroom not found.');
  }

  const result = await prisma.classroomMember.deleteMany({
    where: { classroomId, studentId }
  });
  if (result.count === 0) {
    throw httpError(404, 'STUDENT_NOT_ENROLLED', 'Student is not enrolled in this classroom.');
  }
}

module.exports = {
  createClassroom,
  deleteClassroom,
  enrollStudent,
  getClassroom,
  listClassrooms,
  listStudents,
  removeStudent,
  updateClassroom,
  classroomAccessWhere
};
