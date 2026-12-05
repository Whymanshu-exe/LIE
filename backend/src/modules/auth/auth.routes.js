const { Router } = require('express');
const { authenticate } = require('../../middlewares/authenticate');
const { getCurrentUser } = require('./auth.controller');

const router = Router();

router.get('/me', authenticate, getCurrentUser);

module.exports = router;