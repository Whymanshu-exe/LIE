const service = require('./learning-deck.service');

async function uploadMaterial(req, res) {
  const material = await service.uploadMaterial(req.user, req.validated.body, req.file);
  return res.status(201).json({
    success: true,
    message: 'Learning material uploaded.',
    data: { material }
  });
}

async function listMaterials(req, res) {
  const result = await service.listMaterials(req.user, req.validated.query);
  return res.status(200).json({
    success: true,
    message: 'Learning materials retrieved.',
    data: result
  });
}

async function deleteMaterial(req, res) {
  await service.deleteMaterial(req.user.id, req.validated.params.materialId);
  return res.status(200).json({
    success: true,
    message: 'Learning material deleted.',
    data: {}
  });
}

async function generateStudentDeck(req, res) {
  const result = await service.generateStudentDeck(
    req.user.id,
    req.validated.body.materialId
  );
  return res.status(result.cached ? 200 : 202).json({
    success: true,
    message: result.cached ? 'Saved learning deck retrieved.' : 'Learning deck generation queued.',
    data: result
  });
}

async function listStudentDecks(req, res) {
  const result = await service.listStudentDecks(req.user.id, req.validated.query);
  return res.status(200).json({
    success: true,
    message: 'Learning decks retrieved.',
    data: result
  });
}

async function getStudentDeckJob(req, res) {
  const job = await service.getStudentDeckJob(
    req.user.id,
    req.validated.params.jobId
  );
  return res.status(200).json({
    success: true,
    message: 'Learning deck job retrieved.',
    data: { job }
  });
}

async function getStudentDeck(req, res) {
  const deck = await service.getStudentDeck(
    req.user.id,
    req.validated.params.deckId
  );
  return res.status(200).json({
    success: true,
    message: 'Learning deck retrieved.',
    data: { deck }
  });
}

module.exports = {
  deleteMaterial,
  generateStudentDeck,
  getStudentDeck,
  getStudentDeckJob,
  listMaterials,
  listStudentDecks,
  uploadMaterial
};
