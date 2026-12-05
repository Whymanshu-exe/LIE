function getCurrentUser(req, res) {
  res.json({ data: { user: req.user } });
}

module.exports = { getCurrentUser };
