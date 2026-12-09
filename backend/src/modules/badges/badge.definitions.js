// Each badge: key (must match the frontend icon key), title, description,
// progress(stats) -> { current, target }, isEarned(stats) -> boolean
const BADGES = [
  {
    key: 'first-quiz',
    title: 'First Step',
    description: 'Complete your first quiz',
    progress: (s) => ({ current: Math.min(s.totalQuizzes, 1), target: 1 }),
    isEarned: (s) => s.totalQuizzes >= 1,
  },
  {
    key: 'ten-quizzes',
    title: 'Quiz Marathoner',
    description: 'Complete 10 quizzes',
    progress: (s) => ({ current: Math.min(s.totalQuizzes, 10), target: 10 }),
    isEarned: (s) => s.totalQuizzes >= 10,
  },
  {
    key: 'perfect-score',
    title: 'Perfectionist',
    description: 'Score 100% on a quiz',
    progress: (s) => ({ current: s.bestPercent >= 100 ? 1 : 0, target: 1 }),
    isEarned: (s) => s.bestPercent >= 100,
  },
  {
    key: 'high-average',
    title: 'Consistent Achiever',
    description: 'Average 85% or more across 5+ quizzes',
    progress: (s) => ({ current: Math.min(s.totalQuizzes, 5), target: 5 }),
    isEarned: (s) => s.totalQuizzes >= 5 && s.averagePercent >= 85,
  },
  {
    key: 'three-day-streak',
    title: 'On a Roll',
    description: 'Take quizzes on 3 days in a row',
    progress: (s) => ({ current: Math.min(s.longestStreak, 3), target: 3 }),
    isEarned: (s) => s.longestStreak >= 3,
  },
];

module.exports = { BADGES };