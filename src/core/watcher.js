import path from 'node:path';
import chokidar from 'chokidar';

export function createHotReloader({ dirs, onReload, logger, debounceMs = 300 }) {
  const watcher = chokidar.watch(dirs, {
    ignoreInitial: true,
    awaitWriteFinish: { stabilityThreshold: 150, pollInterval: 50 },
    ignored: /(^|[\/\\])\./
  });
  let timer = null;

  const schedule = (filePath) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      Promise.resolve(onReload(filePath))
        .catch((error) => logger?.error('[HOT RELOAD] gagal:', error.message));
    }, debounceMs);
  };

  watcher.on('add', schedule);
  watcher.on('change', schedule);
  watcher.on('unlink', schedule);
  watcher.on('error', (error) => logger?.error('[HOT RELOAD] watcher error:', error.message));

  return {
    watcher,
    close: async () => {
      clearTimeout(timer);
      await watcher.close();
    }
  };
}

export function startHotReload(app) {
  const { config, logger, registry } = app;
  const dirs = [config.commandsDir, path.join(config.root, 'src', 'services')];

  return createHotReloader({
    dirs,
    logger,
    onReload: async (filePath) => {
      const before = registry.all().length;
      const commands = await registry.load();
      const label = filePath ? path.relative(config.root, filePath) : 'file';
      const skipped = registry.errors.length ? `, ${registry.errors.length} dilewati` : '';
      logger.info(`[HOT RELOAD] ${label}: ${commands.length} command aktif (sebelumnya ${before}${skipped}).`);
    }
  });
}
