const MIN_ATTEMPTS_FOR_MASTERY = 2;
const MIN_ATTEMPTS_FOR_TREND = 4;
const REPEATED_EVIDENCE_ATTEMPTS = 5;
const WEAK_MASTERY_THRESHOLD = 60;
const STRONG_MASTERY_THRESHOLD = 80;
const TREND_THRESHOLD = 5;

function roundPercent(value) {
  return Math.round(value);
}

function calculateTrend(attemptScores) {
  if (attemptScores.length < MIN_ATTEMPTS_FOR_TREND) {
    return { direction: 'INSUFFICIENT_DATA', delta: null };
  }

  const recent = attemptScores.slice(-2);
  const previous = attemptScores.slice(-4, -2);
  const recentAverage = recent.reduce((sum, score) => sum + score, 0) / recent.length;
  const previousAverage = previous.reduce((sum, score) => sum + score, 0) / previous.length;
  const delta = roundPercent(recentAverage - previousAverage);

  return {
    direction: delta >= TREND_THRESHOLD
      ? 'IMPROVING'
      : delta <= -TREND_THRESHOLD
        ? 'DECLINING'
        : 'STABLE',
    delta
  };
}

function calculateTopicMastery(evidence) {
  const orderedEvidence = [...evidence].sort((left, right) => (
    new Date(left.submittedAt) - new Date(right.submittedAt)
    || left.attemptId.localeCompare(right.attemptId)
  ));
  const attemptScores = orderedEvidence
    .filter(({ responseCount }) => responseCount > 0)
    .map(({ responseCount, correctCount }) => (correctCount / responseCount) * 100);
  const responseCount = orderedEvidence.reduce((sum, item) => sum + item.responseCount, 0);
  const correctCount = orderedEvidence.reduce((sum, item) => sum + item.correctCount, 0);
  return calculateTopicMasteryFromSummary({
    attemptCount: attemptScores.length,
    responseCount,
    correctCount,
    recentScores: attemptScores.slice(-MIN_ATTEMPTS_FOR_TREND)
  });
}

function calculateTopicMasteryFromSummary(summary = {}) {
  const attemptCount = summary.attemptCount || 0;
  const responseCount = summary.responseCount || 0;
  const correctCount = summary.correctCount || 0;
  const recentScores = (summary.recentScores || []).map((entry) => (
    typeof entry === 'number' ? entry : entry.score
  ));
  const masteryScore = attemptCount >= MIN_ATTEMPTS_FOR_MASTERY
    ? roundPercent((correctCount / responseCount) * 100)
    : null;

  return {
    attemptCount,
    responseCount,
    correctCount,
    observedAccuracy: responseCount
      ? roundPercent((correctCount / responseCount) * 100)
      : null,
    masteryScore,
    masteryLevel: masteryScore === null
      ? 'INSUFFICIENT_EVIDENCE'
      : masteryScore >= STRONG_MASTERY_THRESHOLD
        ? 'STRONG'
        : masteryScore < WEAK_MASTERY_THRESHOLD
          ? 'NEEDS_REVIEW'
          : 'DEVELOPING',
    evidenceStrength: attemptCount === 0
      ? 'NONE'
      : attemptCount < MIN_ATTEMPTS_FOR_MASTERY
        ? 'INSUFFICIENT'
        : attemptCount < REPEATED_EVIDENCE_ATTEMPTS
          ? 'LIMITED'
          : 'REPEATED',
    trend: calculateTrend(recentScores)
  };
}

module.exports = {
  calculateTopicMastery,
  calculateTopicMasteryFromSummary,
  MIN_ATTEMPTS_FOR_MASTERY,
  MIN_ATTEMPTS_FOR_TREND,
  REPEATED_EVIDENCE_ATTEMPTS,
  WEAK_MASTERY_THRESHOLD,
  STRONG_MASTERY_THRESHOLD,
  TREND_THRESHOLD
};
