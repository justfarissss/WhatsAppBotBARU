import { writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { UserError } from '../../src/core/errors.js';
import { findVisual, downloadMedia } from '../../src/services/media.js';
import { runProcess, withTempDir } from '../../src/services/exec.js';
import { config } from '../../src/config.js';

export default {
  name: 'hd',
  aliases: ['upscale', 'hdfoto'],
  description: 'Perbesar dan pertajam foto (reply gambar)',
  usage: '(balas gambar)',
  requireRegister: false,
  tokenCost: 0,
  cooldown: 5,

  async execute(ctx) {
    const visual = findVisual(ctx);
    if (!visual || visual.info.kind !== 'image') {
      throw new UserError('Balas sebuah gambar untuk di-HD-kan.');
    }

    await ctx.reply('⏳ Meng-HD-kan gambar...');
    const inputBuffer = await downloadMedia(ctx.app, visual.source);

    const result = await withTempDir(async (dir) => {
      const input = path.join(dir, 'in.jpg');
      const output = path.join(dir, 'out.jpg');
      await writeFile(input, inputBuffer);
      await runProcess(config.tools.ffmpeg, [
        '-y', '-i', input,
        '-vf', 'scale=iw*2:ih*2:flags=lanczos,unsharp=5:5:0.8:5:5:0.0',
        '-q:v', '2', output
      ], { timeoutMs: 300000 });
      return readFile(output);
    });

    await ctx.send({ image: result, caption: '🖼️ Foto berhasil di-HD-kan' }, { quoted: ctx.msg });
  }
};
