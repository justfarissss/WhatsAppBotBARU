import { statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// Menambahkan ?v=<mtime> ke semua modul lokal agar file yang berubah di-import ulang.
// Modul di node_modules dan loader ini sendiri dilewati.
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') || specifier.startsWith('/') || specifier.startsWith('file:')) {
    let url;
    try {
      url = new URL(specifier, context.parentURL);
    } catch {
      return nextResolve(specifier, context);
    }

    if (url.protocol === 'file:' && !url.search && url.pathname.endsWith('.js')) {
      const file = fileURLToPath(url);
      const isLocal = file.startsWith(`${ROOT}${path.sep}`) && !file.includes(`${path.sep}node_modules${path.sep}`);
      if (isLocal && path.basename(file) !== 'versionLoader.js') {
        try {
          url.search = `?v=${Math.floor(statSync(file).mtimeMs)}`;
          return { url: url.href, shortCircuit: true };
        } catch {
          // File baru saja dihapus; biarkan resolusi normal yang menangani error.
        }
      }
    }
  }

  return nextResolve(specifier, context);
}
