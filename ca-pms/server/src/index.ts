import { env } from './config/env';
import { prisma } from './config/prisma';
import { createApp } from './app';
import { logger } from './utils/logger';

async function bootstrap() {
  await prisma.$connect();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, env: env.NODE_ENV },
      `CA Practice Desk API listening on http://localhost:${env.PORT}`,
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down server gracefully...');
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch(async (err) => {
  logger.fatal({ err }, 'Failed to start CA Practice Desk API');
  await prisma.$disconnect();
  process.exit(1);
});
