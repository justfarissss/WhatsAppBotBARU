import { UserError } from '../../src/core/errors.js';
import { downloadMedia, findVisual } from '../../src/services/media.js';
import { visualToSticker } from '../../src/services/sticker.js';

export default {
  name: 'stickergif',
  aliases: ['sgif', 'stikergif'],
  description: 'Ubah video/GIF jadi sticker animasi',
  usage: '(kirim/balas video atau GIF)',
  tokenCost: 1,
  cooldown: 10,

  async execute(ctx) {
    const visual = findVisual(ctx);
    if (!visual) throw new UserError('Kirim atau balas video/GIF dengan command ini.');
    if (!visual.info.animated) {
      throw new UserError(`Command ini untuk video/GIF. Untuk gambar biasa pakai ${ctx.config.prefix}sticker.`);
    }

    await ctx.reply('⏳ Sticker GIF sedang diproses...');
    const buffer = await downloadMedia(ctx.app, visual.source);
    const webp = await visualToSticker(buffer, visual.info);
    await ctx.send({ sticker: webp, isAnimated: true }, { quoted: ctx.msg });
  }
};
