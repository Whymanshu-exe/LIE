const badgeService = require('./badge.service');

async function listBadges(req, res, next) {
  try {
    const data = await badgeService.getBadgesForUser(req.user.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function checkBadges(req, res, next) {
  try {
    const newlyAwarded = await badgeService.checkAndAward(req.user.id);
    res.json({ success: true, data: { newlyAwarded } });
  } catch (err) {
    next(err);
  }
}

module.exports = { listBadges, checkBadges };