const prisma = require('../../config/prisma');
const httpError = require('../../utils/httpError');
const {
  calculateTopicMasteryFromSummary,
  WEAK_MASTERY_THRESHOLD
} = require('./intelligence/mastery.engine');
const {
  getPrerequisiteClosure,
  wouldCreatePrerequisiteCycle
} = require('./intelligence/knowledge-graph.engine');

function createApexService(database = prisma) {
  async function getStudentKnowledgeGraph(studentId) {
    const [quizzes, historicalTopics] = await Promise.all([
      database.quiz.findMany({
        where: {
          isPublished: true,
          classroom: { members: { some: { studentId } } }
        },
        select: {
          topicId: true,
          questions: {
            select: {
              topicMappings: { select: { topicId: true } }
            }
          }
        }
      }),
      database.studentTopicMasterySummary.findMany({
        where: { studentId },
        select: { topicId: true }
      })
    ]);

    const assignedTopicIds = new Set();
    for (const quiz of quizzes) {
      assignedTopicIds.add(quiz.topicId);
      for (const question of quiz.questions) {
        for (const mapping of question.topicMappings) {
          assignedTopicIds.add(mapping.topicId);
        }
      }
    }
    const seedTopicIds = new Set([
      ...assignedTopicIds,
      ...historicalTopics.map(({ topicId }) => topicId)
    ]);

    if (!seedTopicIds.size) return { nodes: [], edges: [] };

    const ownerIds = await getTopicOwnerIds(database, seedTopicIds);
    const topics = await database.topic.findMany({
      where: { subject: { ownerId: { in: ownerIds } } },
      select: {
        id: true,
        name: true,
        subjectId: true,
        subject: { select: { name: true } }
      }
    });
    const allTopicIds = topics.map(({ id }) => id);
    const topicIdSet = new Set(allTopicIds);
    const prerequisiteEdges = await database.topicPrerequisite.findMany({
      where: { topicId: { in: allTopicIds } },
      select: { topicId: true, prerequisiteTopicId: true }
    });
    const eligibleEdges = prerequisiteEdges.filter(({ prerequisiteTopicId }) => (
      topicIdSet.has(prerequisiteTopicId)
    ));
    const visibleTopicIds = getPrerequisiteClosure(seedTopicIds, eligibleEdges);
    const topicById = new Map(topics.map((topic) => [topic.id, topic]));

    return {
      nodes: [...visibleTopicIds]
        .map((topicId) => topicById.get(topicId))
        .filter(Boolean)
        .map((topic) => ({
          id: topic.id,
          name: topic.name,
          subjectId: topic.subjectId,
          subjectName: topic.subject.name,
          assigned: assignedTopicIds.has(topic.id)
        }))
        .sort((left, right) => left.subjectName.localeCompare(right.subjectName)
          || left.name.localeCompare(right.name)),
      edges: eligibleEdges
        .filter(({ topicId, prerequisiteTopicId }) => (
          visibleTopicIds.has(topicId) && visibleTopicIds.has(prerequisiteTopicId)
        ))
        .map(({ topicId, prerequisiteTopicId }) => ({ topicId, prerequisiteTopicId }))
    };
  }

  async function getStudentMastery(studentId) {
    const graph = await getStudentKnowledgeGraph(studentId);
    const topicIds = graph.nodes.map(({ id }) => id);
    const summaries = topicIds.length
      ? await database.studentTopicMasterySummary.findMany({
          where: { studentId, topicId: { in: topicIds } },
          select: {
            topicId: true,
            attemptCount: true,
            responseCount: true,
            correctCount: true,
            recentScores: true
          }
        })
      : [];
    const summaryByTopic = new Map(summaries.map((summary) => [summary.topicId, summary]));

    const topics = graph.nodes.map((topic) => ({
      ...topic,
      ...calculateTopicMasteryFromSummary(summaryByTopic.get(topic.id))
    }));
    const masteryByTopicId = new Map(topics.map((topic) => [topic.id, topic]));
    const prerequisiteGaps = graph.edges.flatMap(({ topicId, prerequisiteTopicId }) => {
      const prerequisite = masteryByTopicId.get(prerequisiteTopicId);
      if (
        prerequisite &&
        prerequisite.masteryScore !== null &&
        prerequisite.masteryScore >= WEAK_MASTERY_THRESHOLD
      ) {
        return [];
      }

      return [{
        topicId,
        topicName: masteryByTopicId.get(topicId)?.name,
        prerequisiteTopicId,
        prerequisiteTopicName: prerequisite?.name,
        masteryScore: prerequisite?.masteryScore ?? null,
        status: prerequisite?.masteryLevel || 'INSUFFICIENT_EVIDENCE'
      }];
    });

    return { topics, prerequisiteGaps };
  }

  async function listTopicPrerequisites(teacherId, topicId) {
    const topic = await database.topic.findFirst({
      where: { id: topicId, subject: { ownerId: teacherId } },
      select: { id: true }
    });
    if (!topic) throw httpError(404, 'TOPIC_NOT_FOUND', 'Topic not found.');

    return database.topicPrerequisite.findMany({
      where: {
        topicId,
        prerequisiteTopic: { subject: { ownerId: teacherId } }
      },
      orderBy: { createdAt: 'asc' },
      include: {
        prerequisiteTopic: {
          select: {
            id: true,
            name: true,
            subject: { select: { id: true, name: true } }
          }
        }
      }
    });
  }

  async function createTopicPrerequisite(teacherId, topicId, prerequisiteTopicId) {
    if (topicId === prerequisiteTopicId) {
      throw httpError(400, 'INVALID_PREREQUISITE', 'A topic cannot be its own prerequisite.');
    }

    return database.$transaction(async (transaction) => {
      const [topic, prerequisite] = await Promise.all([
        transaction.topic.findFirst({
          where: { id: topicId, subject: { ownerId: teacherId } },
          select: { id: true }
        }),
        transaction.topic.findFirst({
          where: { id: prerequisiteTopicId, subject: { ownerId: teacherId } },
          select: { id: true }
        })
      ]);
      if (!topic || !prerequisite) {
        throw httpError(404, 'TOPIC_NOT_FOUND', 'Topic or prerequisite topic not found.');
      }

      const existingEdges = await transaction.topicPrerequisite.findMany({
        where: { topic: { subject: { ownerId: teacherId } } },
        select: { topicId: true, prerequisiteTopicId: true }
      });
      if (wouldCreatePrerequisiteCycle(topicId, prerequisiteTopicId, existingEdges)) {
        throw httpError(409, 'PREREQUISITE_CYCLE', 'This prerequisite would create a topic cycle.');
      }

      try {
        return await transaction.topicPrerequisite.create({
          data: { topicId, prerequisiteTopicId },
          include: {
            prerequisiteTopic: {
              select: { id: true, name: true, subject: { select: { id: true, name: true } } }
            }
          }
        });
      } catch (error) {
        if (error.code === 'P2002') {
          throw httpError(409, 'PREREQUISITE_EXISTS', 'That prerequisite relationship already exists.');
        }
        throw error;
      }
    }, { isolationLevel: 'Serializable' });
  }

  async function deleteTopicPrerequisite(teacherId, topicId, prerequisiteTopicId) {
    const topic = await database.topic.findFirst({
      where: { id: topicId, subject: { ownerId: teacherId } },
      select: { id: true }
    });
    if (!topic) throw httpError(404, 'TOPIC_NOT_FOUND', 'Topic not found.');

    const result = await database.topicPrerequisite.deleteMany({
      where: {
        topicId,
        prerequisiteTopicId,
        topic: { subject: { ownerId: teacherId } },
        prerequisiteTopic: { subject: { ownerId: teacherId } }
      }
    });
    if (!result.count) {
      throw httpError(404, 'PREREQUISITE_NOT_FOUND', 'Prerequisite relationship not found.');
    }
  }

  return {
    createTopicPrerequisite,
    deleteTopicPrerequisite,
    getStudentKnowledgeGraph,
    getStudentMastery,
    listTopicPrerequisites
  };
}

async function getTopicOwnerIds(database, topicIds) {
  const topics = await database.topic.findMany({
    where: { id: { in: [...topicIds] } },
    select: { subject: { select: { ownerId: true } } }
  });
  return [...new Set(topics.map(({ subject }) => subject.ownerId))];
}

module.exports = { ...createApexService(), createApexService };
