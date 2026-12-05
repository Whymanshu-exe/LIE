function getHealth(_req, res) {
  res.json({ data: { status: 'ok' } });
}

module.exports = { getHealth };
