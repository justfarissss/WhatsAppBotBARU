import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const MAX_LOG = 30000;

export function runProcess(command, args, { timeoutMs = 120000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';

    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdout = keepTail(stdout + chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr = keepHeadAndTail(stderr + chunk);
    });

    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });

    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }
      const error = new Error(`${path.basename(command)} gagal (code ${code ?? signal})`);
      reject(Object.assign(error, { code, stdout, stderr }));
    });
  });
}

export async function withTempDir(task) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'kmbot-'));
  try {
    return await task(dir);
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

function keepTail(text) {
  return text.length > MAX_LOG ? text.slice(-MAX_LOG) : text;
}

function keepHeadAndTail(text) {
  return text.length > MAX_LOG ? `${text.slice(0, 5000)}\n...\n${text.slice(-20000)}` : text;
}
