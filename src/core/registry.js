import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULTS = {
  aliases: [],
  description: '',
  usage: '',
  cooldown: 3,
  tokenCost: 1,
  requireRegister: true,
  groupOnly: false,
  privateOnly: false,
  adminOnly: false,
  botAdminRequired: false,
  ownerOnly: false
};

export class CommandRegistry {
  constructor({ dir, logger }) {
    this.dir = dir;
    this.logger = logger;
    this.byName = new Map();
    this.commands = [];
    this.errors = [];
  }

  async load() {
    const byName = new Map();
    const commands = [];
    const errors = [];

    for (const file of await listCommandFiles(this.dir)) {
      try {
        const { default: definition } = await import(`${pathToFileURL(file).href}?v=${Date.now()}`);
        const command = normalize(definition, file, this.dir);
        const keys = [command.name, ...command.aliases];
        const clash = keys.find((key) => byName.has(key));
        if (clash) throw new Error(`nama "${clash}" sudah dipakai command lain`);
        for (const key of keys) byName.set(key, command);
        commands.push(command);
      } catch (error) {
        errors.push({ file, error });
        this.logger.error(`Command ${path.relative(this.dir, file)} dilewati: ${error.message}`);
      }
    }

    this.byName = byName;
    this.commands = commands;
    this.errors = errors;
    return commands;
  }

  get(name) {
    return this.byName.get(name);
  }

  all() {
    return this.commands;
  }
}

async function listCommandFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listCommandFiles(full)));
    } else if (entry.isFile() && entry.name.endsWith('.js') && !entry.name.startsWith('_')) {
      files.push(full);
    }
  }
  return files;
}

function normalize(definition, file, dir) {
  if (!definition || typeof definition !== 'object') throw new Error('file harus `export default { ... }`');
  const name = String(definition.name || '').trim().toLowerCase();
  if (!name || /\s/.test(name)) throw new Error('"name" wajib diisi dan tidak boleh mengandung spasi');
  if (typeof definition.execute !== 'function') throw new Error('"execute" wajib berupa function');

  const folder = path.relative(dir, path.dirname(file)).split(path.sep)[0];
  return {
    ...DEFAULTS,
    ...definition,
    name,
    aliases: (definition.aliases || []).map((alias) => String(alias).toLowerCase()),
    category: definition.category || folder || 'umum',
    file
  };
}
