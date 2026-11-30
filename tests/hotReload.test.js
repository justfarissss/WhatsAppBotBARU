import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, unlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createHotReloader } from '../src/core/watcher.js';
import { silentLogger } from './helpers.js';

const waitFor = async (condition, timeoutMs = 5000) => {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('waktu habis menunggu hot reload');
};

test('hot reload terpicu saat file ditambah, diubah, dan dihapus', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'kmtest-hot-'));
  const file = path.join(dir, 'feature.js');
  const calls = [];

  const reloader = createHotReloader({
    dirs: [dir],
    debounceMs: 50,
    logger: silentLogger,
    onReload: (changed) => calls.push(changed)
  });
  t.after(async () => {
    await reloader.close();
    await rm(dir, { recursive: true, force: true });
  });

  // Beri waktu chokidar selesai scan awal.
  await new Promise((resolve) => setTimeout(resolve, 400));

  await writeFile(file, 'export default {};', 'utf8');
  await waitFor(() => calls.length >= 1);
  assert.equal(path.basename(calls[0]), 'feature.js');

  await writeFile(file, 'export default { name: "baru" };', 'utf8');
  await waitFor(() => calls.length >= 2);

  await unlink(file);
  await waitFor(() => calls.length >= 3);

  // Debounce: beberapa event dalam waktu dekat tidak boleh memicu banyak reload.
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(calls.length, 3);
});
