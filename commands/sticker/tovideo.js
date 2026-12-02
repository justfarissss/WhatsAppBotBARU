import { writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import WebP from 'node-webpmux';
import { UserError } from '../../src/core/errors.js';
import { findVisual, downloadMedia } from '../../src/services/media.js';
import { runProcess, withTempDir } from '../../src/services/exec.js';
import { config } from '../../src/config.js';

function findAudio(message) {
  if (!message) return null;
  return message.audioMessage ||
    message.extendedTextMessage?.contextInfo?.quotedMessage?.audioMessage ||
    null;
}

function describeBuffer(buffer) {
  if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') return 'webp';
  if (buffer.subarray(0, 6).toString().startsWith('GIF8')) return 'gif';
  if (buffer.subarray(0, 8).toString() === '\x89PNG\r\n\x1a\n') return 'png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return 'jpeg';
  return 'unknown';
}

async function demuxFrames(buffer, dir) {
  const img = new WebP.Image();
  await img.load(buffer);
  if (!img.hasAnim) return null;

  const buffers = await img.demux({ buffers: true });
  if (!buffers.length) return null;

  for (let index = 0; index < buffers.length; index += 1) {
    await writeFile(path.join(dir, `frame_${String(index).padStart(3, '0')}.webp`), buffers[index]);
  }

  const delays = (img.frames || [])
    .map((frame) => Number(frame.delay) || 100)
    .filter((value) => value > 0 && value < 5000);
  const avg = delays.length ? delays.reduce((a, b) => a + b, 0) / delays.length : 100;
  const fps = Math.max(1, Math.min(30, Math.round(1000 / avg)));
  return fps;
}

export default {
  name: 'tovideo',
  aliases: ['stickertoVideo', 'stvtovid'],
  description: 'Ubah sticker (animasi/GIF) jadi video, audio ikut bila ada',
  usage: '(balas sticker)',
  groupOnly: true,
  requireRegister: false,
  tokenCost: 0,
  cooldown: 5,

  async execute(ctx) {
    const visual = findVisual(ctx);
    if (!visual || visual.info.kind !== 'sticker') {
      throw new UserError('Balas sebuah sticker untuk diubah jadi video.');
    }
    if (visual.info.lottie) {
      throw new UserError('Sticker Lottie (animasi .was) belum bisa diubah jadi video.');
    }

    await ctx.reply('⏳ Mengubah sticker jadi video...');
    let sticker;
    try {
      sticker = await downloadMedia(ctx.app, visual.source, { retries: 3 });
    } catch (error) {
      ctx.app.logger?.tag?.('STICKER')?.error?.(`tovideo | gagal mengunduh media | ${error.message}`);
      throw new UserError('Gagal mengunduh sticker dari WhatsApp (jaringan/expired). Coba ulangi dengan reply pesan yang sama.');
    }
    const kind = describeBuffer(sticker);
    if (kind === 'unknown') {
      throw new UserError('Format sticker tidak dikenali. Coba sticker gambar/GIF biasa.');
    }

    const audio = findAudio(ctx.quoted?.message);

    const result = await withTempDir(async (dir) => {
      const output = path.join(dir, 'out.mp4');
      let args;

      if (kind === 'webp') {
        let fps = null;
        try {
          fps = await demuxFrames(sticker, dir);
        } catch {
          fps = null;
        }
        if (fps) {
          // Animated WebP: ffmpeg server sering tidak bisa membaca chunk ANIM/ANMF.
          // Frame didemux dulu pakai node-webpmux, lalu dirangkai jadi video.
          args = ['-y', '-framerate', String(fps), '-i', path.join(dir, 'frame_%03d.webp')];
        }
      }

      if (!args) {
        const input = path.join(dir, `sticker.${kind}`);
        await writeFile(input, sticker);
        args = ['-y', '-stream_loop', '-1', '-i', input];
      }

      if (audio) {
        try {
          const audioFile = path.join(dir, 'audio.ogg');
          const audioBuffer = await downloadMedia(ctx.app, {
            message: { audioMessage: audio },
            key: ctx.quoted?.key || ctx.msg?.key
          });
          await writeFile(audioFile, audioBuffer);
          args.push('-i', audioFile, '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-shortest');
        } catch {
          // Audio gagal diunduh: tetap kirim video tanpa audio.
        }
      }

      args.push(
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
        '-vf', "scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=15",
        '-t', '10', '-movflags', '+faststart', output
      );

      try {
        await runProcess(config.tools.ffmpeg, args, { timeoutMs: 300000 });
      } catch (error) {
        const detail = String(error.stderr || '').split('\n').filter(Boolean).slice(-4).join(' | ');
        ctx.app.logger?.tag?.('STICKER')?.error?.(`tovideo | ffmpeg gagal | ${detail || error.message}`);
        throw new UserError(`Gagal mengubah sticker jadi video. ${detail ? `Detail: ${detail}` : ''}`.trim());
      }
      return readFile(output);
    });

    await ctx.send({ video: result, mimetype: 'video/mp4', caption: '🎬 Sticker → video' }, { quoted: ctx.msg });
  }
};
