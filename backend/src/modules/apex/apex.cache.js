const Redis = require('ioredis');
const config = require('../../config/env');

const CACHE_TTL_SECONDS = 24 * 60 * 60;
let client;

function getClient() {
  if (!config.redisUrl) return null;
  if (!client) {
    client = new Redis(config.redisUrl, {
      commandTimeout: 1000,
      connectTimeout: 1000,
      lazyConnect: true,
      maxRetriesPerRequest: 1
    });
    client.on('error', (error) => {
      console.warn(JSON.stringify({
        event: 'apex.redis_cache_error',
        errorName: error.name
      }));
    });
  }
  return client;
}

async function get(key) {
  const redis = getClient();
  if (!redis) return null;
  try {
    const value = await redis.get(key);
    return value ? JSON.parse(value) : null;
  } catch (error) {
    console.warn(JSON.stringify({
      event: 'apex.cache_read_failed',
      errorName: error.name
    }));
    return null;
  }
}

async function set(key, value) {
  const redis = getClient();
  if (!redis) return;
  try {
    await redis.set(key, JSON.stringify(value), 'EX', CACHE_TTL_SECONDS);
  } catch (error) {
    console.warn(JSON.stringify({
      event: 'apex.cache_write_failed',
      errorName: error.name
    }));
  }
}

async function closeApexCache() {
  if (!client) return;
  await client.quit();
  client = null;
}

module.exports = { closeApexCache, get, set };
