const { Prisma } = require('@prisma/client');
const prisma = require('../../config/prisma');
const httpError = require('../../utils/httpError');
const badgeService = require('../badges/badge.service');
const { createTeacherQuizGenerator } = require('./quiz.generator');

const publicQuestion = ({ id, orderIndex, prompt, options }) => ({ id, orderIndex, prompt, options });

function createEducationService(
  database = prisma,
  { quizGenerator = createTeacherQuizGenerator() } = {}
) {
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

  async function generateQuiz(teacherId, data) {
    let subjectName = data.subjectName?.trim();
    if (data.subjectId) {
      const subject = await database.subject.findFirst({
        where: { id: data.subjectId, ownerId: teacherId },
        select: { id: true, name: true }
      });
      if (!subject) throw httpError(404, 'SUBJECT_NOT_FOUND', 'Subject not found.');
      subjectName = subject.name;
    }

    if (!subjectName) {
      throw httpError(400, 'SUBJECT_REQUIRED', 'Select a subject or enter a subject name.');
    }

    return quizGenerator.generate({
      subjectName,
      topicName: data.topicName,
      difficulty: data.difficulty,
      questionCount: data.questionCount
    });
  }

  async function createQuiz(teacherId, data) {
    for (const [index, question] of data.questions.entries()) {
      if (question.correctOption >= question.options.length) {
        throw httpError(400, 'INVALID_CORRECT_OPTION', `Question ${index + 1} has an invalid correct option.`);
      }
    }

    const topicIds = [...new Set([
      data.topicId,
      ...data.questions.flatMap((question) => question.topicIds || [])
    ])];
    const [topics, classroom] = await Promise.all([
      database.topic.findMany({
        where: { id: { in: topicIds }, subject: { ownerId: teacherId } },
        select: { id: true }
      }),
      database.classroom.findFirst({
        where: { id: data.classroomId, ownerId: teacherId },
        select: { id: true }
      })
    ]);
    if (topics.length !== topicIds.length) {
      throw httpError(404, 'TOPIC_NOT_FOUND', 'A quiz topic was not found in your subjects.');
    }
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
            explanation: question.explanation?.trim() || null,
            topicMappings: {
              create: [...new Set([data.topicId, ...(question.topicIds || [])])]
                .map((topicId) => ({ topicId }))
            }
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
      include: {
        questions: {
          orderBy: { orderIndex: 'asc' },
          include: { topicMappings: { select: { topicId: true } } }
        }
      }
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
    const topicEvidence = new Map();
    for (const question of quiz.questions) {
      const answer = answerByQuestion.get(question.id);
      const topicIds = question.topicMappings?.length
        ? question.topicMappings.map(({ topicId }) => topicId)
        : [quiz.topicId].filter(Boolean);
      for (const topicId of topicIds) {
        const evidence = topicEvidence.get(topicId) || { responseCount: 0, correctCount: 0 };
        evidence.responseCount += 1;
        evidence.correctCount += Number(answer.selectedOption === question.correctOption);
        topicEvidence.set(topicId, evidence);
      }
    }

    const attempt = await database.$transaction(async (transaction) => {
      const savedAttempt = await transaction.quizAttempt.create({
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

      const evidenceRows = [...topicEvidence.entries()].map(([topicId, evidence]) => ({
        attemptId: savedAttempt.id,
        studentId: userId,
        topicId,
        submittedAt: savedAttempt.submittedAt,
        responseCount: evidence.responseCount,
        correctCount: evidence.correctCount
      }));
      if (evidenceRows.length) {
        await transaction.studentTopicAttempt.createMany({ data: evidenceRows });
        const summaryRows = evidenceRows.map((row) => {
          const attemptScore = row.correctCount / row.responseCount * 100;
          return Prisma.sql`(
            ${row.studentId}::uuid, ${row.topicId}::uuid, 1,
            ${row.responseCount}, ${row.correctCount},
            ${JSON.stringify([{
              score: attemptScore,
              submittedAt: row.submittedAt.toISOString(),
              attemptId: row.attemptId
            }])}::jsonb, CURRENT_TIMESTAMP
          )`;
        });
        await transaction.$executeRaw(Prisma.sql`
          INSERT INTO "student_topic_mastery_summaries" (
            "student_id", "topic_id", "attempt_count", "response_count",
            "correct_count", "recent_scores", "updated_at"
          )
          VALUES ${Prisma.join(summaryRows)}
          ON CONFLICT ("student_id", "topic_id") DO UPDATE SET
            "attempt_count" = "student_topic_mastery_summaries"."attempt_count" + 1,
            "response_count" = "student_topic_mastery_summaries"."response_count" + EXCLUDED."response_count",
            "correct_count" = "student_topic_mastery_summaries"."correct_count" + EXCLUDED."correct_count",
            "recent_scores" = (
              SELECT COALESCE(
                jsonb_agg("recent"."entry" ORDER BY "recent"."submitted_at", "recent"."attempt_id"),
                '[]'::jsonb
              )
              FROM (
                SELECT
                  "entry",
                  ("entry"->>'submittedAt')::timestamptz AS "submitted_at",
                  ("entry"->>'attemptId')::uuid AS "attempt_id"
                FROM jsonb_array_elements(
                  "student_topic_mastery_summaries"."recent_scores" || EXCLUDED."recent_scores"
                ) AS scores("entry")
                ORDER BY "submitted_at" DESC, "attempt_id" DESC
                LIMIT 4
              ) AS recent
            ),
            "updated_at" = CURRENT_TIMESTAMP
        `);
      }

      return savedAttempt;
    });

    // Badges are awarded after the transaction commits, so the new attempt is counted.
    // A badge failure must never fail the quiz submission.
    let newlyAwarded = [];
    try {
      newlyAwarded = await badgeService.checkAndAward(userId);
    } catch (error) {
      console.error('Badge check failed', error);
    }

    return {
      id: attempt.id,
      scorePercent: attempt.scorePercent,
      submittedAt: attempt.submittedAt,
      newlyAwarded,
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
    generateQuiz,
    getQuiz,
    getSummary,
    listAttempts,
    listQuizzes,
    listSubjects,
    submitAttempt
  };
}

module.exports = { ...createEducationService(), createEducationService };
