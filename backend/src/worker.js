const { createApexWorker, enqueuePendingWork } = require('./workers/apex.worker');
const prisma = require('./config/prisma');
const { closeApexCache } = require('./modules/apex/apex.cache');
const { closeApexQueue } = require('./modules/apex/apex.queue');
const { closeApexEvents } = require('./modules/apex/apex.events');

async function start() {
  const { connection, worker } = createApexWorker();
  await enqueuePendingWork();
  console.log(JSON.stringify({ event: 'apex.worker_started' }));

  let stopping = false;
  async function shutdown(signal) {
    if (stopping) return;
    stopping = true;
    console.log(JSON.stringify({ event: 'apex.worker_stopping', signal }));
    await worker.close();
    await closeApexQueue();
    await closeApexEvents();
    await closeApexCache();
    await connection.quit();
    await prisma.$disconnect();
  }

  process.once('SIGINT', () => shutdown('SIGINT').then(() => process.exit(0)));
  process.once('SIGTERM', () => shutdown('SIGTERM').then(() => process.exit(0)));
}

start().catch((error) => {
  console.error(JSON.stringify({
    event: 'apex.worker_start_failed',
    errorName: error.name
  }));
  process.exitCode = 1;
});
