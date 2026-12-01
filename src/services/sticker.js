import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import Webpmux from 'node-webpmux';
import { config } from '../config.js';
import { UserError } from '../core/errors.js';
import { formatBytes } from '../utils/format.js';
import { runProcess, withTempDir } from './exec.js';

const SIZE = 512;
const TARGET_BYTES = 500 * 1024;
const MAX_BYTES = 1000 * 1024;
// Untuk sticker suara, durasi video dipertahankan penuh; kualitas/FPS yang turun.
const FULL_TARGET_BYTES = 900 * 1024;
// Target frame untuk mode durasi penuh. Lebih sedikit frame = proses lebih cepat.
const FULL_TARGET_FRAMES = 180;
const FULL_QUALITIES = [40, 30, 22, 15];
const FULL_MAX_ATTEMPTS = 6;

const CONTAIN = `scale=${SIZE}:${SIZE}:force_original_aspect_ratio=decrease,format=rgba,pad=${SIZE}:${SIZE}:(ow-iw)/2:(oh-ih)/2:color=0x00000000`;
const CROP = `scale=${SIZE}:${SIZE}:force_original_aspect_ratio=increase,crop=${SIZE}:${SIZE},format=rgba`;

// Dicoba berurutan sampai ukuran file di bawah TARGET_BYTES (batas aman untuk WhatsApp).
// Utamakan FPS setinggi mungkin (default 30); turunkan ONLY kalau file kebesaran.
function animatedAttempts() {
  const fps = config.media.stickerFps;
  return [
    { fps, seconds: 8, quality: 55 },
    { fps: Math.max(24, Math.round(fps * 0.85)), seconds: 7, quality: 45 },
    { fps: Math.max(18, Math.round(fps * 0.7)), seconds: 6, quality: 35 },
    { fps: 12, seconds: 5, quality: 25 },
    { fps: 10, seconds: 4, quality: 20 }
  ];
}

export async function runFfmpeg(args, timeoutMs = 120000, logger = null) {
  try {
    return await runProcess(config.tools.ffmpeg, ['-hide_banner', '-nostdin', '-y', ...args], { timeoutMs });
  } catch (error) {
    const detail = String(error.stderr || '').trim().split('\n').slice(-2).join(' | ');
    logger?.error(`ffmpeg | gagal | ${error.message}${detail ? ` | ${detail}` : ''}`);
    throw new UserError('Gagal memproses media. Pastikan file gambar/video tidak rusak.', { cause: error });
  }
}

export async function imageToWebp(buffer, { crop = false } = {}) {
  return withTempDir(async (dir) => {
    const input = path.join(dir, 'input');
    const output = path.join(dir, 'output.webp');
    await writeFile(input, buffer);
    await runFfmpeg(['-i', input, '-vf', crop ? CROP : CONTAIN, '-frames:v', '1', '-c:v', 'libwebp', '-lossless', '0', '-q:v', '80', output], 60000);
    return readFile(output);
  });
}

async function probeVideoDuration(file) {
  try {
    const { stdout } = await runProcess('ffprobe', [
      '-v', 'error', '-select_streams', 'v:0',
      '-show_entries', 'stream=duration:format=duration',
      '-of', 'json', file
    ], { timeoutMs: 30000 });
    const parsed = JSON.parse(stdout || '{}');
    const streamDuration = Number(parsed.streams?.[0]?.duration) || 0;
    const formatDuration = Number(parsed.format?.duration) || 0;
    return Math.max(streamDuration, formatDuration);
  } catch {
    return 0;
  }
}

const clampNumber = (value, min, max) => Math.min(max, Math.max(min, value));
const roundFps = (value) => Number(clampNumber(value, 0.05, 30).toFixed(2));

async function videoToWebpFullDuration(input, dir, { crop, logger }) {
  const duration = await probeVideoDuration(input);
  const sourceDuration = duration > 0 ? duration : 0;
  // Target ~180 frame agar proses cepat, FPS maksimal 30.
  let fps = sourceDuration > 0 ? clampNumber(FULL_TARGET_FRAMES / sourceDuration, 0.05, 30) : 10;
  let qualityIndex = 0;
  let quality = FULL_QUALITIES[qualityIndex];
  let best = null;

  logger?.info(
    `video | durasi ${sourceDuration ? `${sourceDuration.toFixed(1)}s` : 'tidak diketahui'} | ` +
    `target ${FULL_TARGET_FRAMES} frame | fps awal ${fps}`
  );

  for (let attempt = 1; attempt <= FULL_MAX_ATTEMPTS; attempt += 1) {
    const target = path.join(dir, `full-${attempt}.webp`);
    const filter = `fps=${fps},${crop ? CROP : CONTAIN}`;
    const started = Date.now();

    logger?.info(`video | encode ${attempt}/${FULL_MAX_ATTEMPTS} | fps=${fps} | q=${quality}`);
    await runFfmpeg([
      '-i', input, '-vf', filter, '-an',
      '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(quality),
      '-loop', '0', '-preset', 'default', target
    ], 300000, logger);

    const data = await readFile(target);
    const elapsed = Date.now() - started;
    if (!best || data.length < best.length) best = data;
    logger?.info(`video | encode ${attempt} selesai | ${formatBytes(data.length)} | ${elapsed}ms`);

    if (data.length <= FULL_TARGET_BYTES) {
      logger?.info(
        `video | selesai | fps=${fps} | q=${quality} | ${formatBytes(data.length)} | ` +
        `durasi ${sourceDuration ? `${sourceDuration.toFixed(1)}s` : 'penuh'}`
      );
      return data;
    }

    // Perkirakan FPS baru dari rasio ukuran; durasi tetap dipertahankan.
    const ratio = FULL_TARGET_BYTES / data.length;
    const nextFps = roundFps(fps * ratio * 0.95);
    logger?.info(
      `video | ${formatBytes(data.length)} > target ${formatBytes(FULL_TARGET_BYTES)} | ` +
      `estimasi fps berikutnya ${nextFps}`
    );

    if (nextFps < fps * 0.95 && nextFps >= 0.1) {
      fps = nextFps;
      continue;
    }

    if (qualityIndex < FULL_QUALITIES.length - 1) {
      qualityIndex += 1;
      quality = FULL_QUALITIES[qualityIndex];
      logger?.warn(`video | fps ${fps} sudah terlalu rendah, turunkan kualitas ke q=${quality}`);
      continue;
    }

    break;
  }

  if (best && best.length <= MAX_BYTES) {
    logger?.warn(`video | target ${formatBytes(FULL_TARGET_BYTES)} tidak tercapai, pakai hasil terkecil ${formatBytes(best.length)}`);
    return best;
  }

  throw new UserError('Video terlalu panjang untuk sticker animasi. Coba video yang lebih pendek.');
}

export async function videoToWebp(buffer, { crop = false, maxSeconds = 8, fullDuration = false, logger = null } = {}) {
  return withTempDir(async (dir) => {
    const input = path.join(dir, 'input');
    await writeFile(input, buffer);

    if (fullDuration) {
      return videoToWebpFullDuration(input, dir, { crop, logger });
    }

    const attempts = animatedAttempts();
    logger?.info(`video | mode normal | target ${formatBytes(TARGET_BYTES)} | ${attempts.length} percobaan`);
    let output = null;

    for (const [index, attempt] of attempts.entries()) {
      const target = path.join(dir, `output-${index}.webp`);
      const filter = `fps=${attempt.fps},${crop ? CROP : CONTAIN}`;
      const seconds = Math.min(maxSeconds, attempt.seconds);
      logger?.info(`video | encode ${index + 1}/${attempts.length} | fps=${attempt.fps} | ${seconds}s | q=${attempt.quality}`);
      await runFfmpeg(['-i', input, '-t', String(seconds), '-vf', filter, '-an', '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(attempt.quality), '-loop', '0', '-preset', 'default', target], 180000, logger);
      output = await readFile(target);
      logger?.info(`video | encode ${index + 1} selesai | ${formatBytes(output.length)}`);
      if (output.length <= TARGET_BYTES) return output;
    }

    if (output.length <= MAX_BYTES) {
      logger?.warn(`video | target ${formatBytes(TARGET_BYTES)} tidak tercapai, pakai ${formatBytes(output.length)}`);
      return output;
    }

    throw new UserError('Ukuran sticker terlalu besar. Coba video yang lebih pendek.');
  });
}

export async function webpToPng(buffer) {
  return withTempDir(async (dir) => {
    const input = path.join(dir, 'input.webp');
    const output = path.join(dir, 'output.png');
    await writeFile(input, buffer);
    await runFfmpeg(['-i', input, '-frames:v', '1', output], 60000);
    return readFile(output);
  });
}

export async function visualToSticker(buffer, info, { crop = false, fullDuration = false, logger = null } = {}) {
  const useVideo = info.animated && info.kind !== 'image';
  logger?.info(
    `visual | ${info.kind || 'media'} | ${useVideo ? 'animasi' : 'statis'} | ` +
    `mode ${fullDuration ? 'durasi penuh' : 'normal'}`
  );

  const webp = useVideo
    ? await videoToWebp(buffer, { crop, fullDuration, logger })
    : await imageToWebp(buffer, { crop });
  logger?.info(`visual | encode selesai | ${formatBytes(webp.length)}`);

  const result = await addStickerMetadata(webp);
  logger?.info(`visual | metadata selesai | ${formatBytes(result.length)}`);
  return result;
}

export async function addStickerMetadata(webp) {
  try {
    const image = new Webpmux.Image();
    await image.load(webp);
    image.exif = buildExif({
      'sticker-pack-id': 'km-studio-sticker',
      'sticker-pack-name': config.sticker.pack,
      'sticker-pack-publisher': config.sticker.author,
      emojis: []
    });
    return await image.save(null);
  } catch {
    // Metadata pack bersifat opsional: kalau gagal, sticker tetap dikirim tanpa nama pack.
    return webp;
  }
}

function buildExif(data) {
  const header = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00]);
  const body = Buffer.from(JSON.stringify(data), 'utf8');
  const exif = Buffer.concat([header, body]);
  exif.writeUIntLE(body.length, 14, 4);
  return exif;
}
