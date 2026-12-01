import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import Webpmux from 'node-webpmux';
import { config } from '../config.js';
import { UserError } from '../core/errors.js';
import { runProcess, withTempDir } from './exec.js';

const SIZE = 512;
const TARGET_BYTES = 500 * 1024;
const MAX_BYTES = 1000 * 1024;
// Untuk sticker suara, durasi video dipertahankan penuh; kualitas/FPS yang turun.
const FULL_TARGET_BYTES = 900 * 1024;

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

export async function runFfmpeg(args, timeoutMs = 120000) {
  try {
    return await runProcess(config.tools.ffmpeg, ['-hide_banner', '-nostdin', '-y', ...args], { timeoutMs });
  } catch (error) {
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

async function videoToWebpFullDuration(input, dir, { crop }) {
  const duration = await probeVideoDuration(input);
  // Target ~300 frame agar file tetap kecil, tetapi FPS tidak lebih dari 30.
  const baseFps = duration > 0 ? clampNumber(300 / duration, 0.05, 30) : 10;
  const fpsLevels = [];
  for (const factor of [1, 0.7, 0.5, 0.35, 0.25, 0.15, 0.1]) {
    const fps = roundFps(baseFps * factor);
    if (!fpsLevels.includes(fps)) fpsLevels.push(fps);
  }
  for (const fps of [1, 0.5, 0.25, 0.1]) {
    if (fps < baseFps && !fpsLevels.includes(fps)) fpsLevels.push(fps);
  }
  fpsLevels.sort((a, b) => b - a);

  const qualities = [55, 40, 28, 18, 10, 5];
  let best = null;
  let index = 0;

  for (const fps of fpsLevels) {
    for (const quality of qualities) {
      const target = path.join(dir, `full-${index++}.webp`);
      const filter = `fps=${fps},${crop ? CROP : CONTAIN}`;
      await runFfmpeg([
        '-i', input, '-vf', filter, '-an',
        '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(quality),
        '-loop', '0', '-preset', 'default', target
      ], 300000);
      const data = await readFile(target);
      if (!best || data.length < best.length) best = data;
      if (data.length <= FULL_TARGET_BYTES) return data;
    }
  }

  if (best && best.length <= MAX_BYTES) return best;
  throw new UserError('Video terlalu panjang untuk sticker animasi. Coba video yang lebih pendek.');
}

export async function videoToWebp(buffer, { crop = false, maxSeconds = 8, fullDuration = false } = {}) {
  return withTempDir(async (dir) => {
    const input = path.join(dir, 'input');
    await writeFile(input, buffer);

    if (fullDuration) {
      return videoToWebpFullDuration(input, dir, { crop });
    }

    let output = null;
    for (const [index, attempt] of animatedAttempts().entries()) {
      const target = path.join(dir, `output-${index}.webp`);
      const filter = `fps=${attempt.fps},${crop ? CROP : CONTAIN}`;
      await runFfmpeg(['-i', input, '-t', String(Math.min(maxSeconds, attempt.seconds)), '-vf', filter, '-an', '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(attempt.quality), '-loop', '0', '-preset', 'default', target], 180000);
      output = await readFile(target);
      if (output.length <= TARGET_BYTES) return output;
    }

    if (output.length <= MAX_BYTES) return output;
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

export async function visualToSticker(buffer, info, { crop = false, fullDuration = false } = {}) {
  const useVideo = info.animated && info.kind !== 'image';
  const webp = useVideo
    ? await videoToWebp(buffer, { crop, fullDuration })
    : await imageToWebp(buffer, { crop });
  return addStickerMetadata(webp);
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
