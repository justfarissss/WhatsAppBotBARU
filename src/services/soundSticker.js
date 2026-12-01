import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { prepareWAMessageMedia, proto } from '@whiskeysockets/baileys';
import { config } from '../config.js';
import { UserError } from '../core/errors.js';
import { sendMessage } from '../core/send.js';
import { formatBytes } from '../utils/format.js';
import { runProcess, withTempDir } from './exec.js';

export const AUDIO_MIME = 'audio/ogg; codecs=opus';

// Sound sticker dikirim sebagai field 134 (audioStickerMessage) yang belum ada di proto Baileys 7.0.0-rc14.
// Isi field 134 disusun manual lalu ditempel saat encode, hanya untuk sticker yang terdaftar di `pending`.
const SOUND_STICKER_TAG = (134 << 3) | 2;

const pending = new Map();
let installed = false;

export function installSoundStickerEncoder() {
  if (installed) return;
  installed = true;

  const originalEncode = proto.Message.encode;
  proto.Message.encode = function encodeWithSoundSticker(message, writer) {
    const sticker = message?.stickerMessage;
    const audio = sticker?.fileSha256 ? pending.get(toHex(sticker.fileSha256)) : undefined;
    if (!audio) return originalEncode.call(this, message, writer);

    const rest = { ...message };
    delete rest.stickerMessage;
    const encoded = originalEncode.call(this, rest, writer);
    encoded.uint32(SOUND_STICKER_TAG).bytes(buildSoundStickerPayload(sticker, audio));
    return encoded;
  };
}

export function buildSoundStickerPayload(sticker, audio) {
  const stickerBytes = proto.Message.StickerMessage.encode(sticker).finish();
  const audioBytes = proto.Message.AudioMessage.encode(audio).finish();
  const stickerWithAudio = Buffer.concat([stickerBytes, varintField(24, 0), lengthField(26, audioBytes)]);
  const innerMessage = lengthField(26, stickerWithAudio);
  return lengthField(1, innerMessage);
}

export async function sendSoundSticker(app, jid, { webp, isAnimated, audio, seconds, quoted, logger = null }) {
  installSoundStickerEncoder();

  logger?.info(`kirim | upload audio ${seconds}s (${formatBytes(audio.length)})...`);
  const prepared = await prepareWAMessageMedia(
    { audio, mimetype: AUDIO_MIME, ptt: false, seconds },
    { upload: app.sock.waUploadToServer, logger: app.baileysLogger }
  );
  if (!prepared.audioMessage) throw new UserError('Gagal menyiapkan audio untuk sticker.');
  logger?.info(`kirim | upload audio selesai | mengirim sticker ${formatBytes(webp.length)}...`);

  const key = sha256Hex(webp);
  pending.set(key, prepared.audioMessage);
  try {
    return await sendMessage(app, jid, { sticker: webp, isAnimated }, { quoted });
  } finally {
    pending.delete(key);
  }
}

// Berdasarkan uji komunitas, audio sound sticker di atas ~950 KB tidak diputar
// oleh WhatsApp. Durasi tetap diproses penuh; bitrate yang diturunkan otomatis.
const MAX_AUDIO_BYTES = 900 * 1024;
const MIN_OPUS_BITRATE = 6000;
const MAX_OPUS_BITRATE = 48000;
const BITRATE_STEP = 1000;

async function encodeOpus(input, output, { maxSeconds = 0, bitrate = MAX_OPUS_BITRATE, timeoutMs = 120000 } = {}) {
  const args = [
    '-hide_banner', '-nostdin', '-y', '-i', input,
    '-vn', '-map', '0:a:0', '-map_metadata', '-1',
    '-avoid_negative_ts', 'make_zero'
  ];
  if (maxSeconds > 0) args.push('-t', String(maxSeconds));
  args.push(
    '-c:a', 'libopus', '-b:a', String(bitrate), '-vbr', 'constrained',
    '-ac', '1', '-ar', '48000', '-f', 'ogg', output
  );
  await runProcess(config.tools.ffmpeg, args, { timeoutMs });
}

function chooseBitrate(durationSeconds) {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return MAX_OPUS_BITRATE;
  // Sisakan ruang untuk overhead container dan variasi VBR.
  const budgetBits = MAX_AUDIO_BYTES * 8 * 0.9;
  const raw = Math.floor(budgetBits / durationSeconds);
  const clamped = Math.min(MAX_OPUS_BITRATE, Math.max(MIN_OPUS_BITRATE, raw));
  return Math.max(MIN_OPUS_BITRATE, Math.floor(clamped / BITRATE_STEP) * BITRATE_STEP);
}

function encodeTimeout(durationSeconds) {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 10 * 60 * 1000;
  return Math.min(30 * 60 * 1000, Math.max(2 * 60 * 1000, Math.round(durationSeconds * 2000 + 60000)));
}

async function probeAudio(file) {
  try {
    const { stdout } = await runProcess('ffprobe', [
      '-v', 'error', '-select_streams', 'a:0',
      '-show_entries', 'stream=codec_name,duration:format=duration',
      '-of', 'json', file
    ], { timeoutMs: 30000 });
    const parsed = JSON.parse(stdout || '{}');
    const streamDuration = Number(parsed.streams?.[0]?.duration) || 0;
    const formatDuration = Number(parsed.format?.duration) || 0;
    return {
      codec: parsed.streams?.[0]?.codec_name || '',
      duration: Math.max(streamDuration, formatDuration)
    };
  } catch {
    return { codec: '', duration: 0 };
  }
}

export async function toOpusOgg(buffer, maxSeconds = 0, logger = null) {
  const limit = Number(maxSeconds) > 0 ? Math.max(1, Number(maxSeconds)) : 0;

  return withTempDir(async (dir) => {
    const input = path.join(dir, 'input');
    const output = path.join(dir, 'output.ogg');
    await writeFile(input, buffer);

    const source = await probeAudio(input);
    const planned = limit > 0 && source.duration > 0 ? Math.min(source.duration, limit) : source.duration;
    let bitrate = chooseBitrate(planned);
    const timeoutMs = encodeTimeout(planned);
    logger?.info(
      `audio | sumber ${source.duration ? `${source.duration.toFixed(1)}s` : 'tidak diketahui'} | ` +
      `bitrate ${bitrate / 1000}k | batas ${formatBytes(MAX_AUDIO_BYTES)}`
    );

    const started = Date.now();
    try {
      await encodeOpus(input, output, { maxSeconds: limit, bitrate, timeoutMs });
    } catch (error) {
      const detail = String(error.stderr || '').trim().split('\n').slice(-2).join(' | ');
      logger?.error(`audio | ffmpeg gagal | ${error.message}${detail ? ` | ${detail}` : ''}`);
      if (/matches no streams|does not contain any stream/i.test(error.stderr || '')) {
        throw new UserError('Media ini tidak punya audio.', { cause: error });
      }
      throw new UserError('Gagal memproses audio. Coba file lain.', { cause: error });
    }

    let data = await readFile(output);
    logger?.info(`audio | encode selesai | ${formatBytes(data.length)} | ${Date.now() - started}ms`);

    if (data.length > MAX_AUDIO_BYTES) {
      // Durasi tidak dipotong: bitrate yang diturunkan sampai muat.
      const ratio = MAX_AUDIO_BYTES / data.length;
      const lower = Math.max(MIN_OPUS_BITRATE, Math.floor((bitrate * ratio * 0.9) / BITRATE_STEP) * BITRATE_STEP);
      if (lower < bitrate) {
        logger?.warn(`audio | ${formatBytes(data.length)} > ${formatBytes(MAX_AUDIO_BYTES)}, turunkan bitrate ke ${lower / 1000}k`);
        bitrate = lower;
        await encodeOpus(input, output, { maxSeconds: limit, bitrate, timeoutMs });
        data = await readFile(output);
      }
    }
    if (data.length > MAX_AUDIO_BYTES) {
      throw new UserError('Audio terlalu panjang untuk sticker suara (batas audio WhatsApp ~900 KB). Coba audio yang lebih pendek.');
    }

    const info = await probeAudio(output);
    if (info.codec && info.codec !== 'opus') {
      throw new UserError('Format audio tidak didukung WhatsApp untuk sticker suara.');
    }

    const duration = info.duration || planned || 1;
    const seconds = Math.max(1, Math.round(limit > 0 ? Math.min(duration, limit) : duration));
    logger?.info(`audio | selesai | ${seconds}s | ${formatBytes(data.length)} | total ${Date.now() - started}ms`);
    return { buffer: data, seconds };
  });
}

function varint(value) {
  const bytes = [];
  let rest = value;
  while (rest > 0x7f) {
    bytes.push((rest & 0x7f) | 0x80);
    rest >>>= 7;
  }
  bytes.push(rest);
  return Buffer.from(bytes);
}

function varintField(fieldNumber, value) {
  return Buffer.concat([varint(fieldNumber << 3), varint(value)]);
}

function lengthField(fieldNumber, bytes) {
  return Buffer.concat([varint((fieldNumber << 3) | 2), varint(bytes.length), bytes]);
}

function toHex(bytes) {
  return Buffer.from(bytes).toString('hex');
}

function sha256Hex(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}
