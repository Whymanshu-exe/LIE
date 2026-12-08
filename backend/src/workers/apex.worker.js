const { Worker } = require('bullmq');
const Redis = require('ioredis');
const config = require('../config/env');
const prisma = require('../config/prisma');
const { createApexService } = require('../modules/apex/apex.service');
const { createLearningDeckGenerator } = require('../modules/apex/learning-deck.generator');
const { createDocumentIndexService } = require('../modules/apex/document-index.service');
const { createLearningDeckService } = require('../modules/apex/learning-deck.service');
const apexQueue = require('../modules/apex/apex.queue');
const apexCache = require('../modules/apex/apex.cache');
const apexEvents = require('../modules/apex/apex.events');

function createApexWorker({
  database = prisma,
  redisUrl = config.redisUrl,
  queueName = apexQueue.queueName
} = {}) {
  if (!redisUrl) {
    throw new Error('REDIS_URL is required to start the APEX worker.');
  }

  const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
  const documentIndex = createDocumentIndexService(database);
  const service = createLearningDeckService(
    database,
    createLearningDeckGenerator(),
    createApexService(database),
    apexQueue,
    apexCache,
    documentIndex
  );
  const worker = new Worker(queueName, async (job) => {
    if (job.name === 'ingest-material') {
      await documentIndex.indexMaterial(job.data.materialId);
      return;
    }
    if (job.name === 'generate-deck') {
      await service.processDeckGenerationJob(job.data.jobId);
      return;
    }
    throw new Error(`Unknown APEX job type: ${job.name}`);
  }, {
    connection,
    concurrency: 2,
    lockDuration: (config.geminiTimeoutMs * 4) + 30_000,
    maxStalledCount: 2
  });

  worker.on('failed', (job, error) => {
    if (!job || job.attemptsMade < job.opts.attempts) return;
    const errorCode = typeof error.code === 'string' ? error.code.slice(0, 80) : 'BACKGROUND_JOB_FAILED';
    const update = job.name === 'ingest-material'
      ? database.apexMaterial.updateMany({
          where: { id: job.data.materialId },
          data: { ingestionStatus: 'FAILED', ingestionError: errorCode }
        })
      : database.learningDeckJob.updateMany({
          where: { id: job.data.jobId, status: { not: 'COMPLETED' } },
          data: { status: 'FAILED', errorCode }
        });
    update
      .then(async () => {
        if (job.name === 'generate-deck' && job.data?.jobId) {
          const failedJob = await database.learningDeckJob.findUnique({
            where: { id: job.data.jobId },
            include: { deck: { include: { sourceMaterial: { select: { id: true, title: true, mimeType: true } }, topics: { select: { topic: { select: { id: true, name: true, subject: { select: { id: true, name: true } } } } } } } } }
          });
          if (failedJob) {
            await apexEvents.publishJob(job.data.jobId, {
              id: failedJob.id,
              status: failedJob.status,
              progress: failedJob.progress,
              errorCode: failedJob.errorCode,
              createdAt: failedJob.createdAt,
              completedAt: failedJob.completedAt,
              deck: null
            });
          }
        }
      })
      .catch((updateError) => {
        console.error(JSON.stringify({
          event: 'apex.job_failure_state_update_failed',
          jobType: job.name,
          errorName: updateError.name
        }));
      });
  });

  worker.on('error', (error) => {
    console.error(JSON.stringify({
      event: 'apex.worker_error',
      errorName: error.name
    }));
  });

  return { connection, worker };
}

async function enqueuePendingWork(database = prisma) {
  const pendingMaterials = await database.apexMaterial.findMany({
    where: { ingestionStatus: { in: ['PENDING', 'PROCESSING'] } },
    select: { id: true },
    take: 500
  });
  for (const material of pendingMaterials) {
    await apexQueue.enqueueMaterialIngestion(material.id);
  }

  const pendingJobs = await database.learningDeckJob.findMany({
    where: { status: { in: ['QUEUED', 'PROCESSING'] } },
    select: { id: true },
    take: 500
  });
  for (const job of pendingJobs) {
    await apexQueue.enqueueDeckGeneration(job.id);
  }
}

module.exports = { createApexWorker, enqueuePendingWork };
