const prisma = require('../../config/prisma');
const httpError = require('../../utils/httpError');
const { buildClassroomReport } = require('./classroomReport');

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

async function createClassroomMaterial(classroomId, teacherId, data, database = prisma) {
  const classroom = await database.classroom.findFirst({
    where: { id: classroomId, ownerId: teacherId },
    select: { id: true }
  });
  if (!classroom) {
    throw httpError(404, 'CLASSROOM_NOT_FOUND', 'Classroom not found.');
  }

  return database.classroomMaterial.create({
    data: {
      classroomId,
      sharedById: teacherId,
      title: data.title.trim(),
      description: data.description?.trim() || null,
      url: data.url
    },
    include: {
      classroom: { select: { id: true, name: true } },
      sharedBy: { select: { id: true, name: true, displayName: true } }
    }
  });
}

async function listClassroomMaterials(user, database = prisma) {
  const classroomAccess = user.role === 'TEACHER'
    ? { ownerId: user.id }
    : { members: { some: { studentId: user.id } } };

  return database.classroomMaterial.findMany({
    where: { classroom: classroomAccess },
    orderBy: { createdAt: 'desc' },
    include: {
      classroom: { select: { id: true, name: true } },
      sharedBy: { select: { id: true, name: true, displayName: true } }
    }
  });
}

async function getClassroomLeaderboard(classroomId, user, database = prisma) {
  const classroom = await database.classroom.findFirst({
    where: classroomAccessWhere(classroomId, user),
    select: { id: true, name: true }
  });
  if (!classroom) {
    throw httpError(404, 'CLASSROOM_NOT_FOUND', 'Classroom not found.');
  }

  const [members, scoreGroups] = await Promise.all([
    database.classroomMember.findMany({
      where: { classroomId },
      include: {
        student: { select: { id: true, name: true, displayName: true } }
      }
    }),
    database.quizAttempt.groupBy({
      by: ['userId'],
      where: { quiz: { classroomId, isPublished: true } },
      _avg: { scorePercent: true },
      _count: { _all: true }
    })
  ]);
  const scoresByStudent = new Map(scoreGroups.map((group) => [group.userId, group]));
  const entries = members.map(({ student }) => {
    const scores = scoresByStudent.get(student.id);
    return {
      studentId: student.id,
      displayName: student.displayName || student.name,
      attemptCount: scores?._count._all || 0,
      averageScore: scores ? Math.round(scores._avg.scorePercent) : null,
      isCurrentUser: student.id === user.id
    };
  });

  entries.sort((left, right) => (
    (right.averageScore ?? -1) - (left.averageScore ?? -1)
    || left.displayName.localeCompare(right.displayName)
  ));

  return {
    classroom,
    entries: entries.map((entry, index) => ({ rank: index + 1, ...entry }))
  };
}

async function getClassroomPerformance(classroomId, teacherId, database = prisma) {
  const classroom = await database.classroom.findFirst({
    where: { id: classroomId, ownerId: teacherId },
    select: { id: true, name: true }
  });
  if (!classroom) {
    throw httpError(404, 'CLASSROOM_NOT_FOUND', 'Classroom not found.');
  }

  const members = await database.classroomMember.findMany({
    where: { classroomId },
    include: {
      student: { select: { id: true, name: true, displayName: true } }
    }
  });
  const [quizzes, attemptGroups] = await Promise.all([
    database.quiz.findMany({
      where: { classroomId, isPublished: true },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        _count: { select: { questions: true } }
      }
    }),
    database.quizAttempt.groupBy({
      by: ['userId', 'quizId'],
      where: {
        userId: { in: members.map(({ student }) => student.id) },
        quiz: { classroomId, isPublished: true }
      },
      _avg: { scorePercent: true },
      _count: { _all: true },
      _max: { submittedAt: true }
    })
  ]);

  const studentStats = new Map();
  const quizStats = new Map();
  let totalAttemptCount = 0;
  let totalScore = 0;

  for (const group of attemptGroups) {
    const attempts = group._count._all;
    const average = group._avg.scorePercent;
    const weightedScore = average * attempts;
    totalAttemptCount += attempts;
    totalScore += weightedScore;

    const student = studentStats.get(group.userId) || {
      attemptCount: 0,
      totalScore: 0,
      quizzesAttempted: 0,
      lastActivity: null
    };
    student.attemptCount += attempts;
    student.totalScore += weightedScore;
    student.quizzesAttempted += 1;
    if (!student.lastActivity || group._max.submittedAt > student.lastActivity) {
      student.lastActivity = group._max.submittedAt;
    }
    studentStats.set(group.userId, student);

    const quiz = quizStats.get(group.quizId) || {
      attemptCount: 0,
      totalScore: 0,
      studentCount: 0
    };
    quiz.attemptCount += attempts;
    quiz.totalScore += weightedScore;
    quiz.studentCount += 1;
    quizStats.set(group.quizId, quiz);
  }

  const students = members.map(({ student }) => {
    const stats = studentStats.get(student.id);
    return {
      studentId: student.id,
      displayName: student.displayName || student.name,
      attemptCount: stats?.attemptCount || 0,
      quizzesAttempted: stats?.quizzesAttempted || 0,
      averageScore: stats ? Math.round(stats.totalScore / stats.attemptCount) : null,
      lastActivity: stats?.lastActivity || null
    };
  });
  students.sort((left, right) => (
    (right.averageScore ?? -1) - (left.averageScore ?? -1)
    || left.displayName.localeCompare(right.displayName)
  ));

  return {
    classroom,
    summary: {
      studentCount: members.length,
      quizCount: quizzes.length,
      attemptCount: totalAttemptCount,
      averageScore: totalAttemptCount ? Math.round(totalScore / totalAttemptCount) : null
    },
    students,
    quizzes: quizzes.map((quiz) => {
      const stats = quizStats.get(quiz.id);
      return {
        id: quiz.id,
        title: quiz.title,
        questionCount: quiz._count.questions,
        studentCount: stats?.studentCount || 0,
        attemptCount: stats?.attemptCount || 0,
        averageScore: stats ? Math.round(stats.totalScore / stats.attemptCount) : null
      };
    })
  };
}

async function getClassroomReport(classroomId, teacherId, database = prisma) {
  const classroom = await database.classroom.findFirst({
    where: { id: classroomId, ownerId: teacherId },
    select: { id: true, name: true }
  });
  if (!classroom) {
    throw httpError(404, 'CLASSROOM_NOT_FOUND', 'Classroom not found.');
  }

  const [members, rawAttempts] = await Promise.all([
    database.classroomMember.findMany({
      where: { classroomId },
      include: {
        student: { select: { id: true, name: true } }
      }
    }),
    database.quizAttempt.findMany({
      where: { quiz: { classroomId } },
      select: {
        userId: true,
        scorePercent: true,
        submittedAt: true,
        quiz: {
          select: {
            title: true,
            topic: { select: { id: true, name: true } }
          }
        },
        answers: {
          select: {
            questionId: true,
            selectedOption: true,
            isCorrect: true,
            confidence: true,
            question: { select: { prompt: true, options: true } }
          }
        }
      }
    })
  ]);

  const students = members.map(({ student }) => ({
    id: student.id,
    name: student.name
  }));

  const attempts = rawAttempts.map((attempt) => ({
    userId: attempt.userId,
    quizTitle: attempt.quiz.title,
    topicId: attempt.quiz.topic.id,
    topicName: attempt.quiz.topic.name,
    scorePercent: attempt.scorePercent,
    submittedAt: attempt.submittedAt,
    answers: attempt.answers.map((answer) => ({
      questionId: answer.questionId,
      prompt: answer.question.prompt,
      options: answer.question.options,
      selectedOption: answer.selectedOption,
      isCorrect: answer.isCorrect,
      confidence: answer.confidence
    }))
  }));

  return buildClassroomReport({ classroom, students, attempts });
}

module.exports = {
  createClassroom,
  createClassroomMaterial,
  deleteClassroom,
  enrollStudent,
  getClassroomLeaderboard,
  getClassroomPerformance,
  getClassroomReport,
  getClassroom,
  listClassroomMaterials,
  listClassrooms,
  listStudents,
  removeStudent,
  updateClassroom,
  classroomAccessWhere
};
