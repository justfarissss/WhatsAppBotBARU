import { FirebaseBackend } from './firebaseBackend.js';
import { LocalBackend } from './localBackend.js';
import { UserRepository } from './repository.js';

export async function createRepository(config, logger, { autoFlush = true } = {}) {
  const { driver, localFile, flushIntervalMs, firebase } = config.db;

  let backend;
  if (driver === 'firebase') {
    backend = await FirebaseBackend.create(firebase);
  } else if (driver === 'local') {
    backend = new LocalBackend(localFile);
  } else {
    throw new Error(`DB_DRIVER "${driver}" tidak dikenal. Pakai "local" atau "firebase".`);
  }

  const repo = new UserRepository({ backend, logger, flushIntervalMs });
  await repo.load();
  if (autoFlush) repo.startAutoFlush();
  return repo;
}
