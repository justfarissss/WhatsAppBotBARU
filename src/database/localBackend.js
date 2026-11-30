import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

export class LocalBackend {
  constructor(file) {
    this.file = file;
    this.name = `file lokal ${path.basename(file)}`;
    this.rows = new Map();
  }

  async loadAll() {
    let raw;
    try {
      raw = await readFile(this.file, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }

    const parsed = raw.trim() ? JSON.parse(raw) : {};
    this.rows = new Map(Object.entries(parsed.users || {}));
    return [...this.rows.values()];
  }

  async saveMany(records) {
    for (const record of records) this.rows.set(String(record.id), record);

    await mkdir(path.dirname(this.file), { recursive: true });
    const payload = JSON.stringify({ users: Object.fromEntries(this.rows) }, null, 2);
    const tmp = `${this.file}.tmp`;
    await writeFile(tmp, payload, 'utf8');
    await rename(tmp, this.file);
  }
}
