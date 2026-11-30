import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { runProcess } from './exec.js';

const MAX_MS = 6000;

async function safeRun(command, args = [], fallback = '-') {
  try {
    const { stdout } = await runProcess(command, args, { timeoutMs: MAX_MS });
    return stdout.trim() || fallback;
  } catch {
    return fallback;
  }
}

function firstLine(text, fallback = '-') {
  return String(text || '').split('\n').map((line) => line.trim()).find(Boolean) || fallback;
}

function pickValue(text, key, fallback = '-') {
  const line = String(text || '')
    .split('\n')
    .find((entry) => entry.startsWith(`${key}:`));
  return line ? line.slice(key.length + 1).trim() : fallback;
}

async function osRelease() {
  try {
    const raw = await readFile('/etc/os-release', 'utf8');
    const result = {};
    for (const line of raw.split('\n')) {
      const [key, ...rest] = line.split('=');
      if (key && rest.length) result[key] = rest.join('=').replace(/^"|"$/g, '');
    }
    return result.PRETTY_NAME || result.NAME || `${os.type()} ${os.release()}`;
  } catch {
    return `${os.type()} ${os.release()}`;
  }
}

async function publicIp() {
  const urls = ['https://api.ipify.org?format=text', 'https://ifconfig.me/ip'];
  for (const url of urls) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (!response.ok) continue;
      const text = (await response.text()).trim();
      if (text && text.length < 100) return text;
    } catch {
      // coba sumber berikutnya
    }
  }
  return '-';
}

function localIps() {
  const addresses = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const item of list || []) {
      if (item.family === 'IPv4' && !item.internal && item.address) addresses.push(item.address);
    }
  }
  return [...new Set(addresses)].slice(0, 5);
}

function pingTarget() {
  const target = process.platform === 'win32'
    ? ['ping', ['-n', '1', '-w', '2000', '1.1.1.1']]
    : ['ping', ['-c', '1', '-W', '2', '1.1.1.1']];
  return target;
}

function parsePing(text) {
  const match = /time[=<]\s*([\d.]+)\s*ms/i.exec(text || '');
  return match ? `${match[1]} ms` : firstLine(text, '-');
}

function memoryLine() {
  const total = os.totalmem();
  const free = os.freemem();
  const used = total - free;
  const percent = total ? Math.round((used / total) * 100) : 0;
  const mb = (bytes) => `${Math.round(bytes / 1024 / 1024).toLocaleString('id-ID')} MB`;
  return `${mb(total)} total | ${mb(used)} terpakai | ${mb(free)} bebas (${percent}%)`;
}

function cpuLine(info) {
  const cpus = os.cpus() || [];
  const model = cpus[0]?.model || pickValue(info.lscpu, 'Model name', 'Unknown CPU');
  const cores = cpus.length || pickValue(info.lscpu, 'CPU(s)', '?');
  const threads = pickValue(info.lscpu, 'Thread(s) per core', '?');
  const sockets = pickValue(info.lscpu, 'Socket(s)', '?');
  const mhz = pickValue(info.lscpu, 'CPU max MHz', cpus[0]?.speed ? String(cpus[0].speed) : '?');
  return `${model} — ${cores} core, ${threads} thread/core, ${sockets} socket, ${mhz} MHz`;
}

export async function collectServerInfo(app) {
  const [lscpu, uname, df, free, docker, compose, npm, pingRaw, ipPub, release] = await Promise.all([
    safeRun('lscpu', []),
    safeRun('uname', ['-a']),
    safeRun('df', ['-h', '/'], '-'),
    safeRun('free', ['-h'], '-'),
    safeRun('docker', ['--version']),
    safeRun('docker', ['compose', 'version']),
    safeRun('npm', ['-v']),
    (async () => {
      const [command, args] = pingTarget();
      return safeRun(command, args);
    })(),
    publicIp(),
    osRelease()
  ]);

  const diskLine = df !== '-' ? df.split('\n').filter(Boolean).slice(0, 2).join(' | ') : '-';
  const freeLine = free !== '-' ? free.split('\n').filter(Boolean).slice(0, 2).join(' | ') : memoryLine();

  return {
    os: release,
    kernel: firstLine(uname),
    hostname: os.hostname(),
    arch: os.arch(),
    platform: process.platform,
    node: process.version,
    npm,
    uptimeServer: formatSeconds(os.uptime()),
    loadAverage: os.loadavg().map((value) => value.toFixed(2)).join(', '),
    cpu: cpuLine({ lscpu }),
    memory: memoryLine(),
    memoryDetail: freeLine,
    disk: diskLine,
    ipLocal: localIps().join(', ') || '-',
    ipPublic: ipPub,
    ping: parsePing(pingRaw),
    docker: firstLine(docker),
    compose: firstLine(compose),
    botUptime: formatSeconds((Date.now() - app.startedAt) / 1000),
    database: app.config.db.driver,
    commands: app.registry.all().length,
    pid: process.pid
  };
}

export function formatSeconds(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return [days && `${days}h`, hours && `${hours}j`, minutes && `${minutes}m`, `${secs}d`]
    .filter(Boolean)
    .join(' ');
}

export function formatServerInfo(info) {
  return [
    '🖥️ *SERVER INFO — KM Studio*',
    '━━━━━━━━━━━━━━',
    `🧩 OS: ${info.os}`,
    `🌐 Kernel: ${info.kernel}`,
    `🏷️ Hostname: ${info.hostname}`,
    `⚙️ Arsitektur: ${info.arch} (${info.platform})`,
    `🕒 Uptime server: ${info.uptimeServer}`,
    `📈 Load average: ${info.loadAverage}`,
    '━━━━━━━━━━━━━━',
    `🖲️ CPU: ${info.cpu}`,
    `🧠 RAM: ${info.memory}`,
    `📋 RAM detail: ${info.memoryDetail}`,
    `💾 Disk (/): ${info.disk}`,
    '━━━━━━━━━━━━━━',
    `📍 IP lokal: ${info.ipLocal}`,
    `🌍 IP publik: ${info.ipPublic}`,
    `🏓 Ping ke 1.1.1.1: ${info.ping}`,
    '━━━━━━━━━━━━━━',
    `🐳 Docker: ${info.docker}`,
    `📦 Compose: ${info.compose}`,
    `🟢 Node: ${info.node} | npm ${info.npm}`,
    `🤖 Bot uptime: ${info.botUptime}`,
    `🗄️ Database: ${info.database} | ${info.commands} command`,
    `🔧 PID: ${info.pid}`
  ].join('\n');
}
