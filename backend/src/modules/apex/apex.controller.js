const service = require('./apex.service');

async function getStudentMastery(req, res) {
  const mastery = await service.getStudentMastery(req.user.id);
  return res.status(200).json({
    success: true,
    message: 'Topic mastery retrieved.',
    data: mastery
  });
}

async function getStudentKnowledgeGraph(req, res) {
  const graph = await service.getStudentKnowledgeGraph(req.user.id);
  return res.status(200).json({
    success: true,
    message: 'Knowledge graph retrieved.',
    data: graph
  });
}

async function listTopicPrerequisites(req, res) {
  const prerequisites = await service.listTopicPrerequisites(
    req.user.id,
    req.validated.params.topicId
  );
  return res.status(200).json({
    success: true,
    message: 'Topic prerequisites retrieved.',
    data: { prerequisites }
  });
}

async function createTopicPrerequisite(req, res) {
  const prerequisite = await service.createTopicPrerequisite(
    req.user.id,
    req.validated.params.topicId,
    req.validated.body.prerequisiteTopicId
  );
  return res.status(201).json({
    success: true,
    message: 'Topic prerequisite created.',
    data: { prerequisite }
  });
}

async function deleteTopicPrerequisite(req, res) {
  await service.deleteTopicPrerequisite(
    req.user.id,
    req.validated.params.topicId,
    req.validated.params.prerequisiteTopicId
  );
  return res.status(200).json({
    success: true,
    message: 'Topic prerequisite removed.',
    data: {}
  });
}

module.exports = {
  createTopicPrerequisite,
  deleteTopicPrerequisite,
  getStudentKnowledgeGraph,
  getStudentMastery,
  listTopicPrerequisites
};
