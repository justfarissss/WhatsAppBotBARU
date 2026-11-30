export class UserRepository {
  constructor({ backend, logger, flushIntervalMs = 10000 }) {
    this.backend = backend;
    this.logger = logger;
    this.flushIntervalMs = flushIntervalMs;
    this.users = new Map();
    this.dirty = new Set();
    this.queue = Promise.resolve();
    this.timer = null;
  }

  async load() {
    const rows = await this.backend.loadAll();
    for (const row of rows) this.users.set(String(row.id), row);
    this.logger.info(`Database (${this.backend.name}): ${this.users.size} user dimuat.`);
  }

  get(id) {
    return this.users.get(id);
  }

  all() {
    return [...this.users.values()];
  }

  create(record) {
    this.users.set(record.id, record);
    this.touch(record);
    return record;
  }

  touch(record) {
    record.updatedAt = Date.now();
    this.dirty.add(record.id);
  }

  flush() {
    const next = this.queue.then(() => this.writeDirty());
    this.queue = next.catch(() => {});
    return next;
  }

  async writeDirty() {
    if (!this.dirty.size) return 0;
    const ids = [...this.dirty];
    this.dirty.clear();
    const rows = ids.map((id) => this.users.get(id)).filter(Boolean);
    try {
      await this.backend.saveMany(rows);
      return rows.length;
    } catch (error) {
      for (const id of ids) this.dirty.add(id);
      throw error;
    }
  }

  startAutoFlush() {
    this.stopAutoFlush();
    this.timer = setInterval(() => {
      this.flush().catch((error) => this.logger.error('Gagal menyimpan database:', error.message));
    }, this.flushIntervalMs);
    this.timer.unref?.();
  }

  stopAutoFlush() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async stop() {
    this.stopAutoFlush();
    await this.flush();
    await this.backend.close?.();
  }
}
