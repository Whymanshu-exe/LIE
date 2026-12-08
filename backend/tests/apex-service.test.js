const test = require('node:test');
const assert = require('node:assert/strict');
const { createApexService } = require('../src/modules/apex/apex.service');

const topicFixtures = [
  { id: 'topic-foundation', name: 'Foundations', subjectId: 'subject-id', subject: { name: 'Math' } },
  { id: 'topic-intermediate', name: 'Intermediate', subjectId: 'subject-id', subject: { name: 'Math' } },
  { id: 'topic-advanced', name: 'Advanced', subjectId: 'subject-id', subject: { name: 'Math' } },
  { id: 'topic-unrelated', name: 'Unrelated', subjectId: 'subject-id', subject: { name: 'Math' } }
];

function createGraphDatabase(masterySummaries = []) {
  let topicFindManyCalls = 0;
  return {
    quiz: {
      findMany: async (args) => {
        assert.deepEqual(args.where, {
          isPublished: true,
          classroom: { members: { some: { studentId: 'student-id' } } }
        });
        return [{
          topicId: 'topic-advanced',
          questions: [{ topicMappings: [{ topicId: 'topic-advanced' }] }]
        }];
      }
    },
    studentTopicMasterySummary: {
      findMany: async (args) => {
        if (!args.where.topicId) return [{ topicId: 'topic-foundation' }];
        assert.equal(args.where.studentId, 'student-id');
        return masterySummaries;
      }
    },
    topic: {
      findMany: async (args) => {
        topicFindManyCalls += 1;
        if (args.where.id) {
          return [{ subject: { ownerId: 'teacher-id' } }];
        }
        return topicFixtures;
      }
    },
    topicPrerequisite: {
      findMany: async () => [
        { topicId: 'topic-advanced', prerequisiteTopicId: 'topic-intermediate' },
        { topicId: 'topic-intermediate', prerequisiteTopicId: 'topic-foundation' },
        { topicId: 'topic-unrelated', prerequisiteTopicId: 'missing-topic' }
      ]
    },
    getTopicFindManyCalls: () => topicFindManyCalls
  };
}

test('student knowledge graph is limited to assigned topics and their prerequisites', async () => {
  const database = createGraphDatabase();
  const service = createApexService(database);

  const graph = await service.getStudentKnowledgeGraph('student-id');

  assert.deepEqual(graph.nodes.map(({ id }) => id), [
    'topic-advanced',
    'topic-foundation',
    'topic-intermediate'
  ]);
  assert.deepEqual(graph.nodes.find(({ id }) => id === 'topic-advanced').assigned, true);
  assert.deepEqual(graph.nodes.find(({ id }) => id === 'topic-foundation').assigned, false);
  assert.deepEqual(graph.edges, [
    { topicId: 'topic-advanced', prerequisiteTopicId: 'topic-intermediate' },
    { topicId: 'topic-intermediate', prerequisiteTopicId: 'topic-foundation' }
  ]);
  assert.equal(database.getTopicFindManyCalls(), 2);
});

test('student mastery uses precomputed summaries and exposes prerequisite gaps', async () => {
  const database = createGraphDatabase([
    {
      topicId: 'topic-foundation',
      attemptCount: 1,
      responseCount: 4,
      correctCount: 4,
      recentScores: [100]
    },
    {
      topicId: 'topic-intermediate',
      attemptCount: 2,
      responseCount: 10,
      correctCount: 5,
      recentScores: [50, 50]
    }
  ]);
  const service = createApexService(database);

  const result = await service.getStudentMastery('student-id');
  const foundation = result.topics.find(({ id }) => id === 'topic-foundation');
  const intermediate = result.topics.find(({ id }) => id === 'topic-intermediate');
  const advanced = result.topics.find(({ id }) => id === 'topic-advanced');

  assert.equal(foundation.masteryScore, null);
  assert.equal(foundation.evidenceStrength, 'INSUFFICIENT');
  assert.equal(intermediate.masteryScore, 50);
  assert.equal(intermediate.masteryLevel, 'NEEDS_REVIEW');
  assert.equal(advanced.masteryLevel, 'INSUFFICIENT_EVIDENCE');
  assert.deepEqual(result.prerequisiteGaps.map(({ prerequisiteTopicId, status }) => ({
    prerequisiteTopicId,
    status
  })), [
    { prerequisiteTopicId: 'topic-intermediate', status: 'NEEDS_REVIEW' },
    { prerequisiteTopicId: 'topic-foundation', status: 'INSUFFICIENT_EVIDENCE' }
  ]);
});

test('teacher can create a prerequisite only between their own topics', async () => {
  let created;
  const database = {
    $transaction: async (callback) => callback(database),
    topic: { findFirst: async () => ({ id: 'topic-id' }) },
    topicPrerequisite: {
      findMany: async () => [],
      create: async ({ data }) => {
        created = data;
        return data;
      }
    }
  };
  const service = createApexService(database);

  await service.createTopicPrerequisite('teacher-id', 'topic-id', 'prerequisite-id');

  assert.deepEqual(created, {
    topicId: 'topic-id',
    prerequisiteTopicId: 'prerequisite-id'
  });
});

test('teacher cannot link a topic owned by another teacher', async () => {
  let created = false;
  const database = {
    $transaction: async (callback) => callback(database),
    topic: {
      findFirst: async ({ where }) => (
        where.id === 'owned-topic' ? { id: 'owned-topic' } : null
      )
    },
    topicPrerequisite: {
      findMany: async () => [],
      create: async () => { created = true; }
    }
  };
  const service = createApexService(database);

  await assert.rejects(
    service.createTopicPrerequisite('teacher-id', 'owned-topic', 'foreign-topic'),
    { code: 'TOPIC_NOT_FOUND', status: 404 }
  );
  assert.equal(created, false);
});

test('teacher cannot create a prerequisite that introduces a cycle', async () => {
  let created = false;
  const database = {
    $transaction: async (callback) => callback(database),
    topic: { findFirst: async () => ({ id: 'topic-id' }) },
    topicPrerequisite: {
      findMany: async () => [
        { topicId: 'topic-a', prerequisiteTopicId: 'topic-b' }
      ],
      create: async () => { created = true; }
    }
  };
  const service = createApexService(database);

  await assert.rejects(
    service.createTopicPrerequisite('teacher-id', 'topic-b', 'topic-a'),
    { code: 'PREREQUISITE_CYCLE', status: 409 }
  );
  assert.equal(created, false);
});
