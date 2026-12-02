import { writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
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
    const sticker = await downloadMedia(ctx.app, visual.source);
    const kind = describeBuffer(sticker);
    if (kind === 'unknown') {
      throw new UserError('Format sticker tidak dikenali ffmpeg. Coba sticker gambar/GIF biasa.');
    }

    const audio = findAudio(ctx.quoted?.message);

    const result = await withTempDir(async (dir) => {
      const input = path.join(dir, `sticker.${kind}`);
      const output = path.join(dir, 'out.mp4');
      await writeFile(input, sticker);

      // -stream_loop -1 harus SEBELUM -i (input option), supaya sticker statis
      // juga menjadi video berdurasi penuh dan animasi tidak berhenti di 1 frame.
      const args = ['-y', '-stream_loop', '-1', '-i', input];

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
