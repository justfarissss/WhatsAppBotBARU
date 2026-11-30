import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { prepareWAMessageMedia, proto } from '@whiskeysockets/baileys';
import { config } from '../config.js';
import { UserError } from '../core/errors.js';
import { sendMessage } from '../core/send.js';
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

export async function sendSoundSticker(app, jid, { webp, isAnimated, audio, seconds, quoted }) {
  installSoundStickerEncoder();

  const prepared = await prepareWAMessageMedia(
    { audio, mimetype: AUDIO_MIME, ptt: false, seconds },
    { upload: app.sock.waUploadToServer, logger: app.baileysLogger }
  );
  if (!prepared.audioMessage) throw new UserError('Gagal menyiapkan audio untuk sticker.');

  const key = sha256Hex(webp);
  pending.set(key, prepared.audioMessage);
  try {
    return await sendMessage(app, jid, { sticker: webp, isAnimated }, { quoted });
  } finally {
    pending.delete(key);
  }
}

const MAX_AUDIO_BYTES = 900 * 1024;
const MAX_AUDIO_SECONDS = 60;

async function encodeOpus(input, output, maxSeconds, bitrate) {
  await runProcess(config.tools.ffmpeg, [
    '-hide_banner', '-nostdin', '-y', '-i', input,
    '-vn', '-map', '0:a:0', '-map_metadata', '-1', '-t', String(maxSeconds),
    '-avoid_negative_ts', 'make_zero',
    '-c:a', 'libopus', '-b:a', bitrate, '-ac', '1', '-ar', '48000',
    '-f', 'ogg', output
  ], { timeoutMs: 120000 });
}

async function probeAudio(file) {
  try {
    const { stdout } = await runProcess('ffprobe', [
      '-v', 'error', '-select_streams', 'a:0',
      '-show_entries', 'stream=codec_name:format=duration',
      '-of', 'json', file
    ], { timeoutMs: 30000 });
    const parsed = JSON.parse(stdout || '{}');
    return {
      codec: parsed.streams?.[0]?.codec_name || '',
      duration: Number(parsed.format?.duration || 0)
    };
  } catch {
    return { codec: '', duration: 0 };
  }
}

export async function toOpusOgg(buffer, requestedSeconds) {
  const maxSeconds = Math.min(MAX_AUDIO_SECONDS, Math.max(1, Number(requestedSeconds) || 60));

  return withTempDir(async (dir) => {
    const input = path.join(dir, 'input');
    const output = path.join(dir, 'output.ogg');
    await writeFile(input, buffer);

    try {
      await encodeOpus(input, output, maxSeconds, '48k');
    } catch (error) {
      if (/matches no streams|does not contain any stream/i.test(error.stderr || '')) {
        throw new UserError('Media ini tidak punya audio.', { cause: error });
      }
      throw new UserError('Gagal memproses audio. Coba file lain.', { cause: error });
    }

    let data = await readFile(output);
    if (data.length > MAX_AUDIO_BYTES) {
      // WhatsApp menolak/membungkam audio sticker di atas ~1MB. Turunkan bitrate.
      await encodeOpus(input, output, maxSeconds, '32k');
      data = await readFile(output);
    }
    if (data.length > MAX_AUDIO_BYTES) {
      throw new UserError('Audio terlalu besar untuk sticker suara. Coba audio yang lebih pendek.');
    }

    const info = await probeAudio(output);
    if (info.codec && info.codec !== 'opus') {
      throw new UserError('Format audio tidak didukung WhatsApp untuk sticker suara.');
    }

    const seconds = Math.max(1, Math.min(maxSeconds, Math.round(info.duration || parseDuration('') || maxSeconds)));
    return { buffer: data, seconds };
  });
}

function parseDuration(stderr) {
  const match = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr || '');
  if (!match) return null;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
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
