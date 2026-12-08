const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateTopicMastery,
  calculateTopicMasteryFromSummary
} = require('../src/modules/apex/intelligence/mastery.engine');
const {
  getPrerequisiteClosure,
  wouldCreatePrerequisiteCycle
} = require('../src/modules/apex/intelligence/knowledge-graph.engine');

test('one quiz attempt is not reported as established topic mastery', () => {
  const result = calculateTopicMastery([{
    attemptId: 'attempt-1',
    submittedAt: new Date('2026-01-01T00:00:00Z'),
    responseCount: 10,
    correctCount: 10
  }]);

  assert.equal(result.observedAccuracy, 100);
  assert.equal(result.masteryScore, null);
  assert.equal(result.masteryLevel, 'INSUFFICIENT_EVIDENCE');
  assert.equal(result.evidenceStrength, 'INSUFFICIENT');
  assert.equal(result.trend.direction, 'INSUFFICIENT_DATA');
});

test('mastery combines historical responses and identifies weak topics', () => {
  const result = calculateTopicMastery([
    {
      attemptId: 'attempt-1',
      submittedAt: new Date('2026-01-01T00:00:00Z'),
      responseCount: 4,
      correctCount: 2
    },
    {
      attemptId: 'attempt-2',
      submittedAt: new Date('2026-01-02T00:00:00Z'),
      responseCount: 6,
      correctCount: 3
    }
  ]);

  assert.equal(result.attemptCount, 2);
  assert.equal(result.responseCount, 10);
  assert.equal(result.correctCount, 5);
  assert.equal(result.masteryScore, 50);
  assert.equal(result.masteryLevel, 'NEEDS_REVIEW');
  assert.equal(result.evidenceStrength, 'LIMITED');
});

test('mastery trend compares the latest two attempts with the previous two', () => {
  const evidence = [50, 50, 100, 100].map((score, index) => ({
    attemptId: `attempt-${index}`,
    submittedAt: new Date(`2026-01-0${index + 1}T00:00:00Z`),
    responseCount: 2,
    correctCount: score / 50
  }));
  const result = calculateTopicMastery(evidence);

  assert.equal(result.trend.direction, 'IMPROVING');
  assert.equal(result.trend.delta, 50);
});

test('precomputed mastery summary preserves lifetime accuracy and recent trend', () => {
  const result = calculateTopicMasteryFromSummary({
    attemptCount: 6,
    responseCount: 20,
    correctCount: 16,
    recentScores: [40, 50, 80, 90].map((score, index) => ({
      score,
      submittedAt: `2026-01-0${index + 1}T00:00:00.000Z`,
      attemptId: `attempt-${index}`
    }))
  });

  assert.equal(result.masteryScore, 80);
  assert.equal(result.evidenceStrength, 'REPEATED');
  assert.deepEqual(result.trend, { direction: 'IMPROVING', delta: 40 });
});

test('prerequisite closure includes every ancestor and cycle detection rejects loops', () => {
  const edges = [
    { topicId: 'advanced', prerequisiteTopicId: 'intermediate' },
    { topicId: 'intermediate', prerequisiteTopicId: 'foundation' }
  ];

  assert.deepEqual(
    [...getPrerequisiteClosure(['advanced'], edges)].sort(),
    ['advanced', 'foundation', 'intermediate']
  );
  assert.equal(wouldCreatePrerequisiteCycle('foundation', 'advanced', edges), true);
  assert.equal(wouldCreatePrerequisiteCycle('advanced', 'foundation', edges), false);
  assert.equal(wouldCreatePrerequisiteCycle('same', 'same', []), true);
});
