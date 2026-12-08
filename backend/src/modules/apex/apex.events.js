const Redis = require('ioredis');
const config = require('../../config/env');

let publisher;
let subscriber;

function getPublisher() {
  if (!config.redisUrl) return null;
  if (!publisher) {
    publisher = new Redis(config.redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1 });
    publisher.on('error', () => {});
  }
  return publisher;
}

async function publishJob(jobId, payload) {
  const redis = getPublisher();
  if (!redis) return;
  try {
    await redis.publish(`apex:job:${jobId}`, JSON.stringify(payload));
  } catch {
    // best effort; clients can fall back to polling
  }
}

async function subscribeJob(jobId, onMessage) {
  if (!config.redisUrl) return async () => {};
  const redis = new Redis(config.redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1 });
  redis.on('error', () => {});
  const channel = `apex:job:${jobId}`;
  await redis.subscribe(channel);
  const handler = (messageChannel, message) => {
    if (messageChannel !== channel) return;
    try { onMessage(JSON.parse(message)); } catch { /* ignore */ }
  };
  redis.on('message', handler);
  return async () => {
    try {
      redis.off('message', handler);
      await redis.unsubscribe(channel);
      await redis.quit();
    } catch {
      redis.disconnect();
    }
  };
}

async function closeApexEvents() {
  if (publisher) {
    const client = publisher;
    publisher = null;
    try { await client.quit(); } catch { client.disconnect(); }
  }
  if (subscriber) {
    const client = subscriber;
    subscriber = null;
    try { await client.quit(); } catch { client.disconnect(); }
  }
}

module.exports = { closeApexEvents, publishJob, subscribeJob };
