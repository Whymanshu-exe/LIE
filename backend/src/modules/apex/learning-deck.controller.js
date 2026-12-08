const service = require('./learning-deck.service');
const apexEvents = require('./apex.events');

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

async function streamStudentDeckJob(req, res) {
  const { jobId } = req.validated.params;
  const studentId = req.user.id;

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (res.flushHeaders) res.flushHeaders();

  let closed = false;
  let unsubscribe = async () => {};
  let timer;
  req.on('close', () => { closed = true; });

  const send = (event, data) => {
    if (closed) return;
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  const finishIfTerminal = (job) => job?.status === 'COMPLETED' || job?.status === 'FAILED';

  const cleanup = async () => {
    clearInterval(timer);
    await unsubscribe();
  };

  try {
    const initial = await service.getStudentDeckJob(studentId, jobId);
    send('job', initial);
    if (finishIfTerminal(initial)) {
      res.end();
      return;
    }

    unsubscribe = await apexEvents.subscribeJob(jobId, async (job) => {
      if (closed) return;
      if (job?.id !== jobId) return;
      send('job', job);
      if (finishIfTerminal(job)) {
        await cleanup();
        if (!closed) res.end();
      }
    });

    // safety poll in case pubsub message is missed
    timer = setInterval(async () => {
      if (closed) return;
      try {
        const job = await service.getStudentDeckJob(studentId, jobId);
        send('job', job);
        if (finishIfTerminal(job)) {
          await cleanup();
          if (!closed) res.end();
        }
      } catch {
        // ignore transient poll errors
      }
    }, 2000);

    req.on('close', async () => {
      closed = true;
      await cleanup();
    });
  } catch (error) {
    if (!closed) {
      send('error', {
        code: error.code || 'LEARNING_DECK_JOB_STREAM_FAILED',
        message: error.message || 'Could not stream learning deck job.'
      });
      res.end();
    }
    await cleanup();
  }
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

async function explainDeckQuestion(req, res) {
  const result = await service.explainDeckQuestion(req.user.id, req.validated.body);
  return res.status(200).json({
    success: true,
    message: 'AI explanation generated.',
    data: result
  });
}

module.exports = {
  deleteMaterial,
  explainDeckQuestion,
  generateStudentDeck,
  getStudentDeck,
  getStudentDeckJob,
  listMaterials,
  listStudentDecks,
  streamStudentDeckJob,
  uploadMaterial
};
