// ADJUST: copy the same import line auth.service.js uses for `database`
const database = require('../../config/prisma');
const config = require('../../config/env');
const { BADGES } = require('./badge.definitions');
const { getBadgeSignedUrl, isConfigured: isB2Configured } = require('./badge.storage');

const CDN_BASE = (config.badgeCdnBaseUrl || process.env.BADGE_CDN_BASE_URL || '').replace(/\/$/, '');

async function badgeImageUrl(key) {
  if (isB2Configured()) {
    try {
      return await getBadgeSignedUrl(key);
    } catch (error) {
      // Fall back to static CDN URL if B2 signing fails.
      console.error(JSON.stringify({ event: 'badge.signed_url_failed', badgeKey: key, errorName: error.name }));
    }
  }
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

  return Promise.all(BADGES.map(async (badge) => {
    const earned = ownedMap.has(badge.key);
    return {
      key: badge.key,
      title: badge.title,
      description: badge.description,
      earned,
      awardedAt: ownedMap.get(badge.key) || null,
      imageUrl: earned ? await badgeImageUrl(badge.key) : null,
      progress: badge.progress(stats),
    };
  }));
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