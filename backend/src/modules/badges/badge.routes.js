const { Router } = require('express');
const { authenticate } = require('../../middlewares/authenticate');
const { listBadges, checkBadges } = require('./badge.controller');

const router = Router();

router.get('/', authenticate, listBadges);
router.post('/check', authenticate, checkBadges);

module.exports = router;