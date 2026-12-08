const { Queue } = require('bullmq');
const Redis = require('ioredis');
const config = require('../../config/env');
const httpError = require('../../utils/httpError');

const queueName = 'apex-background-work';
let queue;

function getQueue() {
  if (!config.redisUrl) {
    throw httpError(503, 'APEX_QUEUE_UNAVAILABLE', 'Background learning services are not configured.');
  }
  if (!queue) {
    const connection = new Redis(config.redisUrl, {
      enableReadyCheck: false,
      lazyConnect: true,
      maxRetriesPerRequest: null
    });
    connection.on('error', (error) => {
      console.error(JSON.stringify({
        event: 'apex.redis_queue_error',
        errorName: error.name
      }));
    });
    queue = new Queue(queueName, {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 1500 },
        removeOnComplete: 1000,
        removeOnFail: 5000
      }
    });
  }
  return queue;
}

async function enqueueMaterialIngestion(materialId) {
  const queueClient = getQueue();
  await enqueueUnique(queueClient, `ingest-${materialId}`, 'ingest-material', { materialId });
}

async function enqueueDeckGeneration(jobId) {
  const queueClient = getQueue();
  await enqueueUnique(queueClient, `deck-${jobId}`, 'generate-deck', { jobId });
}

async function enqueueUnique(queueClient, queueJobId, name, data) {
  const existing = await queueClient.getJob(queueJobId);
  if (existing) {
    const state = await existing.getState();
    if (['active', 'waiting', 'delayed', 'waiting-children', 'prioritized'].includes(state)) return;
    await existing.remove();
  }
  await queueClient.add(name, data, { jobId: queueJobId });
}

async function closeApexQueue() {
  if (!queue) return;
  await queue.close();
  queue = null;
}

module.exports = {
  closeApexQueue,
  enqueueDeckGeneration,
  enqueueMaterialIngestion,
  queueName
};
