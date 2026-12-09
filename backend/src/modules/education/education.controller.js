const service = require('./education.service');

async function createSubject(req, res) {
  const subject = await service.createSubject(req.user.id, req.validated.body);
  return res.status(201).json({
    success: true,
    message: 'Subject created.',
    data: { subject }
  });
}

async function listSubjects(req, res) {
  const subjects = await service.listSubjects(req.user.id);
  return res.status(200).json({
    success: true,
    message: 'Subjects retrieved.',
    data: { subjects }
  });
}

async function createTopic(req, res) {
  const topic = await service.createTopic(
    req.user.id,
    req.validated.params.subjectId,
    req.validated.body.name
  );
  return res.status(201).json({
    success: true,
    message: 'Topic created.',
    data: { topic }
  });
}

async function generateQuiz(req, res) {
  const quiz = await service.generateQuiz(req.user.id, req.validated.body);
  return res.status(200).json({
    success: true,
    message: 'Quiz questions generated.',
    data: { quiz }
  });
}

async function createQuiz(req, res) {
  const quiz = await service.createQuiz(req.user.id, req.validated.body);
  return res.status(201).json({
    success: true,
    message: 'Quiz created and assigned.',
    data: { quiz }
  });
}

async function listQuizzes(req, res) {
  const quizzes = await service.listQuizzes(req.user);
  return res.status(200).json({
    success: true,
    message: 'Quizzes retrieved.',
    data: { quizzes }
  });
}

async function getQuiz(req, res) {
  const quiz = await service.getQuiz(req.user, req.validated.params.quizId);
  return res.status(200).json({
    success: true,
    message: 'Quiz retrieved.',
    data: { quiz }
  });
}

async function submitAttempt(req, res) {
  const attempt = await service.submitAttempt(
    req.user.id,
    req.validated.params.quizId,
    req.validated.body.answers
  );
  return res.status(201).json({
    success: true,
    message: 'Quiz submitted.',
    data: { attempt }
  });
}

async function listAttempts(req, res) {
  const attempts = await service.listAttempts(req.user);
  return res.status(200).json({
    success: true,
    message: 'Quiz attempts retrieved.',
    data: { attempts }
  });
}

async function getSummary(req, res) {
  const summary = await service.getSummary(req.user);
  return res.status(200).json({
    success: true,
    message: 'Learning summary retrieved.',
    data: { summary }
  });
}

module.exports = {
  createQuiz,
  createSubject,
  createTopic,
  generateQuiz,
  getQuiz,
  getSummary,
  listAttempts,
  listQuizzes,
  listSubjects,
  submitAttempt
};
