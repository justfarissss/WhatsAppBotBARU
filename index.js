import { register } from 'node:module';

// Loader harus didaftarkan sebelum modul lokal lain di-import,
// supaya perubahan file bisa langsung terpakai tanpa restart.
register('./src/core/versionLoader.js', import.meta.url);

const { config } = await import('./src/config.js');
const { createApp } = await import('./src/app.js');
const { startBot } = await import('./src/bot.js');
const { createLogger } = await import('./src/utils/logger.js');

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
