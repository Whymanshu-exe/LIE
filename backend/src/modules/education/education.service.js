const prisma = require('../../config/prisma');
const httpError = require('../../utils/httpError');

const publicQuestion = ({ id, orderIndex, prompt, options }) => ({ id, orderIndex, prompt, options });

function createEducationService(database = prisma) {
  async function createSubject(ownerId, data) {
    try {
      return await database.subject.create({
        data: {
          ownerId,
          name: data.name.trim(),
          description: data.description?.trim() || null
        }
      });
    } catch (error) {
      if (error.code === 'P2002') {
        throw httpError(409, 'SUBJECT_EXISTS', 'You already have a subject with that name.');
      }
      throw error;
    }
  }

  async function listSubjects(ownerId) {
    return database.subject.findMany({
      where: { ownerId },
      orderBy: { name: 'asc' },
      include: { topics: { orderBy: { name: 'asc' } } }
    });
  }

  async function createTopic(ownerId, subjectId, name) {
    const subject = await database.subject.findFirst({
      where: { id: subjectId, ownerId },
      select: { id: true }
    });
    if (!subject) throw httpError(404, 'SUBJECT_NOT_FOUND', 'Subject not found.');

    try {
      return await database.topic.create({
        data: { subjectId, name: name.trim() }
      });
    } catch (error) {
      if (error.code === 'P2002') {
        throw httpError(409, 'TOPIC_EXISTS', 'That topic already exists in this subject.');
      }
      throw error;
    }
  }

  async function createQuiz(teacherId, data) {
    for (const [index, question] of data.questions.entries()) {
      if (question.correctOption >= question.options.length) {
        throw httpError(400, 'INVALID_CORRECT_OPTION', `Question ${index + 1} has an invalid correct option.`);
      }
    }

    const [topic, classroom] = await Promise.all([
      database.topic.findFirst({
        where: { id: data.topicId, subject: { ownerId: teacherId } },
        select: { id: true }
      }),
      database.classroom.findFirst({
        where: { id: data.classroomId, ownerId: teacherId },
        select: { id: true }
      })
    ]);
    if (!topic) throw httpError(404, 'TOPIC_NOT_FOUND', 'Topic not found in your subjects.');
    if (!classroom) throw httpError(404, 'CLASSROOM_NOT_FOUND', 'Classroom not found.');

    return database.quiz.create({
      data: {
        title: data.title.trim(),
        description: data.description?.trim() || null,
        topicId: data.topicId,
        classroomId: data.classroomId,
        creatorId: teacherId,
        questions: {
          create: data.questions.map((question, orderIndex) => ({
            orderIndex,
            prompt: question.prompt.trim(),
            options: question.options.map((option) => option.trim()),
            correctOption: question.correctOption,
            explanation: question.explanation?.trim() || null
          }))
        }
      },
      include: {
        topic: { include: { subject: true } },
        classroom: { select: { id: true, name: true } },
        questions: { orderBy: { orderIndex: 'asc' } }
      }
    });
  }

  async function listQuizzes(user) {
    const where = user.role === 'TEACHER'
      ? { creatorId: user.id }
      : {
          isPublished: true,
          classroom: { members: { some: { studentId: user.id } } }
        };
    return database.quiz.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        topic: { include: { subject: { select: { id: true, name: true } } } },
        classroom: { select: { id: true, name: true } },
        _count: { select: { questions: true, attempts: true } }
      }
    });
  }

  async function getQuiz(user, quizId) {
    const where = user.role === 'TEACHER'
      ? { id: quizId, creatorId: user.id }
      : {
          id: quizId,
          isPublished: true,
          classroom: { members: { some: { studentId: user.id } } }
        };
    const quiz = await database.quiz.findFirst({
      where,
      include: {
        topic: { include: { subject: { select: { id: true, name: true } } } },
        classroom: { select: { id: true, name: true } },
        questions: { orderBy: { orderIndex: 'asc' } }
      }
    });
    if (!quiz) throw httpError(404, 'QUIZ_NOT_FOUND', 'Quiz not found.');

    return user.role === 'TEACHER'
      ? quiz
      : { ...quiz, questions: quiz.questions.map(publicQuestion) };
  }

  async function submitAttempt(userId, quizId, answers) {
    const quiz = await database.quiz.findFirst({
      where: {
        id: quizId,
        isPublished: true,
        classroom: { members: { some: { studentId: userId } } }
      },
      include: { questions: { orderBy: { orderIndex: 'asc' } } }
    });
    if (!quiz) throw httpError(404, 'QUIZ_NOT_FOUND', 'Quiz not found.');
    if (answers.length !== quiz.questions.length) {
      throw httpError(400, 'ANSWER_COUNT_MISMATCH', 'Submit one answer for every quiz question.');
    }

    const answerByQuestion = new Map(answers.map((answer) => [answer.questionId, answer]));
    if (answerByQuestion.size !== answers.length) {
      throw httpError(400, 'DUPLICATE_ANSWER', 'Each quiz question can only be answered once.');
    }
    for (const question of quiz.questions) {
      const answer = answerByQuestion.get(question.id);
      if (!answer || answer.selectedOption >= question.options.length) {
        throw httpError(400, 'INVALID_ANSWER', 'An answer references an invalid question or option.');
      }
    }

    const correctCount = quiz.questions.reduce(
      (count, question) => count + Number(answerByQuestion.get(question.id).selectedOption === question.correctOption),
      0
    );
    const scorePercent = Math.round((correctCount / quiz.questions.length) * 100);
    const attempt = await database.quizAttempt.create({
      data: {
        quizId,
        userId,
        scorePercent,
        answers: {
          create: quiz.questions.map((question) => {
            const answer = answerByQuestion.get(question.id);
            return {
              questionId: question.id,
              selectedOption: answer.selectedOption,
              confidence: answer.confidence,
              isCorrect: answer.selectedOption === question.correctOption
            };
          })
        }
      },
      include: {
        answers: {
          include: { question: true },
          orderBy: { question: { orderIndex: 'asc' } }
        }
      }
    });

    return {
      id: attempt.id,
      scorePercent: attempt.scorePercent,
      submittedAt: attempt.submittedAt,
      answers: attempt.answers.map(({ selectedOption, confidence, isCorrect, question }) => ({
        questionId: question.id,
        prompt: question.prompt,
        options: question.options,
        selectedOption,
        correctOption: question.correctOption,
        confidence,
        isCorrect,
        explanation: question.explanation
      }))
    };
  }

  async function listAttempts(user) {
    const where = user.role === 'TEACHER'
      ? { quiz: { creatorId: user.id } }
      : { userId: user.id };
    return database.quizAttempt.findMany({
      where,
      orderBy: { submittedAt: 'desc' },
      include: {
        quiz: {
          select: {
            id: true,
            title: true,
            topic: { select: { name: true, subject: { select: { name: true } } } }
          }
        },
        user: { select: { id: true, name: true, email: true } },
        answers: { select: { isCorrect: true, confidence: true } }
      }
    });
  }

  async function getSummary(user) {
    if (user.role === 'TEACHER') {
      const [classrooms, subjectCount, quizCount, attempts] = await Promise.all([
        database.classroom.findMany({
          where: { ownerId: user.id },
          select: { _count: { select: { members: true } } }
        }),
        database.subject.count({ where: { ownerId: user.id } }),
        database.quiz.count({ where: { creatorId: user.id } }),
        database.quizAttempt.aggregate({
          where: { quiz: { creatorId: user.id } },
          _count: { _all: true },
          _avg: { scorePercent: true }
        })
      ]);
      return {
        classroomCount: classrooms.length,
        studentCount: classrooms.reduce((sum, classroom) => sum + classroom._count.members, 0),
        subjectCount,
        quizCount,
        attemptCount: attempts._count._all,
        averageScore: attempts._avg.scorePercent === null
          ? null
          : Math.round(attempts._avg.scorePercent)
      };
    }

    const [classroomCount, attemptCount, attempts, availableQuizCount] = await Promise.all([
      database.classroomMember.count({ where: { studentId: user.id } }),
      database.quizAttempt.count({ where: { userId: user.id } }),
      database.quizAttempt.aggregate({
        where: { userId: user.id },
        _avg: { scorePercent: true }
      }),
      database.quiz.count({
        where: {
          isPublished: true,
          classroom: { members: { some: { studentId: user.id } } }
        }
      })
    ]);
    return {
      classroomCount,
      attemptCount,
      availableQuizCount,
      averageScore: attempts._avg.scorePercent === null
        ? null
        : Math.round(attempts._avg.scorePercent)
    };
  }

  return {
    createSubject,
    createTopic,
    createQuiz,
    getQuiz,
    getSummary,
    listAttempts,
    listQuizzes,
    listSubjects,
    submitAttempt
  };
}

module.exports = { ...createEducationService(), createEducationService };
