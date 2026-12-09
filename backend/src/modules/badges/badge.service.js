// ADJUST: copy the same import line auth.service.js uses for `database`
const database = require('../../config/prisma');
const { BADGES } = require('./badge.definitions');
const CDN_BASE = (process.env.BADGE_CDN_BASE_URL || '').replace(/\/$/, '');

function badgeImageUrl(key) {
  return CDN_BASE ? `${CDN_BASE}/${key}.svg` : null;
}
function dayKey(date) {
  return new Date(date).toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
}

function longestStreak(dates) {
  const days = [...new Set(dates.map(dayKey))].sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const day of days) {
    if (prev && new Date(day) - new Date(prev) === 86400000) run += 1;
    else run = 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

async function computeStats(userId) {
  const attempts = await database.quizAttempt.findMany({
    where: { userId },
    select: { scorePercent: true, submittedAt: true },
  });

  const percents = attempts.map((a) => a.scorePercent);
  const total = attempts.length;

  return {
    totalQuizzes: total,
    bestPercent: total ? Math.max(...percents) : 0,
    averagePercent: total ? percents.reduce((a, b) => a + b, 0) / total : 0,
    longestStreak: longestStreak(attempts.map((a) => a.submittedAt)),
  };
}

// Full list for the badge page: every badge with earned status + progress
async function getBadgesForUser(userId) {
  const [stats, owned] = await Promise.all([
    computeStats(userId),
    database.userBadge.findMany({ where: { userId } }),
  ]);
  const ownedMap = new Map(owned.map((b) => [b.badgeKey, b.awardedAt]));

  return BADGES.map((badge) => {
    const earned = ownedMap.has(badge.key);
    return {
      key: badge.key,
      title: badge.title,
      description: badge.description,
      earned,
      awardedAt: ownedMap.get(badge.key) || null,
      imageUrl: earned ? badgeImageUrl(badge.key) : null,
      progress: badge.progress(stats),
    };
  });
}

// Awards any badge the user has newly earned
async function checkAndAward(userId) {
  const [stats, owned] = await Promise.all([
    computeStats(userId),
    database.userBadge.findMany({ where: { userId } }),
  ]);
  const ownedKeys = new Set(owned.map((b) => b.badgeKey));

  const newly = BADGES.filter(
    (badge) => !ownedKeys.has(badge.key) && badge.isEarned(stats)
  );

  if (newly.length) {
    await database.userBadge.createMany({
      data: newly.map((b) => ({ userId, badgeKey: b.key })),
      skipDuplicates: true,
    });
  }
  return newly.map((b) => ({ key: b.key, title: b.title }));
}

module.exports = { getBadgesForUser, checkAndAward };