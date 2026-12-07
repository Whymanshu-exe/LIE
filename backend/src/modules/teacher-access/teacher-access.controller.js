const service = require('./teacher-access.service');

async function getMyRequest(req, res) {
  const request = await service.getRequest(req.user);
  return res.status(200).json({
    success: true,
    message: 'Teacher access request retrieved.',
    data: { request }
  });
}

async function requestAccess(req, res) {
  const request = await service.requestAccess(req.user, req.validated.body.message);
  return res.status(201).json({
    success: true,
    message: 'Teacher access request submitted.',
    data: { request }
  });
}

async function listRequests(req, res) {
  const requests = await service.listRequests(req.validated.query.status);
  return res.status(200).json({
    success: true,
    message: 'Teacher access requests retrieved.',
    data: { requests }
  });
}

async function resolveRequest(req, res) {
  const request = await service.resolveRequest(
    req.validated.params.requestId,
    req.user.id,
    req.validated.body.decision
  );
  return res.status(200).json({
    success: true,
    message: req.validated.body.decision === 'APPROVED'
      ? 'Teacher access approved.'
      : 'Teacher access request declined.',
    data: { request }
  });
}

module.exports = { getMyRequest, listRequests, requestAccess, resolveRequest };
