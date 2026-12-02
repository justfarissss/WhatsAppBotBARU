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

    await ctx.reply('⏳ Mengubah sticker jadi video...');
    const sticker = await downloadMedia(ctx.app, visual.source);
    const audio = findAudio(ctx.quoted?.message);

    const result = await withTempDir(async (dir) => {
      const input = path.join(dir, 'sticker.webp');
      const output = path.join(dir, 'out.mp4');
      await writeFile(input, sticker);

      const args = ['-y', '-i', input];
      if (audio) {
        const audioFile = path.join(dir, 'audio.ogg');
        await writeFile(audioFile, await downloadMedia(ctx.app, { message: { audioMessage: audio }, key: ctx.quoted.key }));
        args.push('-i', audioFile, '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-shortest');
      }
      args.push(
        '-loop', '0', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
        '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
        '-t', '10', '-movflags', '+faststart', output
      );

      await runProcess(config.tools.ffmpeg, args, { timeoutMs: 300000 });
      return readFile(output);
    });

    await ctx.send({ video: result, mimetype: 'video/mp4', caption: '🎬 Sticker → video' }, { quoted: ctx.msg });
  }
};
