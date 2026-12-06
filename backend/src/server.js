const app = require('./app');
const config = require('./config/env');
const prisma = require('./config/prisma');

const server = app.listen(config.port, () => {
  console.log(`LIE API listening on port ${config.port}`);
});

async function shutdown(signal) {
  console.log(JSON.stringify({ event: 'server.shutdown', signal }));
  server.close(async () => {
    try {
      await prisma.$disconnect();
      process.exit(0);
    } catch (error) {
      console.error(JSON.stringify({ event: 'server.shutdown_error', error: error.message }));
      process.exit(1);
    }
  });

  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
