import { config } from './src/config.js';
import { createApp } from './src/app.js';
import { startBot } from './src/bot.js';
import { createLogger } from './src/utils/logger.js';

const logger = createLogger(config.logLevel);

process.on('unhandledRejection', (reason) => logger.error('Unhandled rejection:', reason));
process.on('uncaughtException', (error) => logger.error('Uncaught exception:', error));

try {
  const app = await createApp({ config, logger });
  logger.info(`${config.botName} siap | prefix "${config.prefix}" | database ${config.db.driver} | ${app.registry.all().length} command dimuat`);
  await startBot(app);
} catch (error) {
  logger.error('Gagal menjalankan bot:', error);
  process.exit(1);
}
