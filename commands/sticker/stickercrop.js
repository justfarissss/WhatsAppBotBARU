import { UserError } from '../../src/core/errors.js';
import { downloadMedia, findVisual } from '../../src/services/media.js';
import { visualToSticker } from '../../src/services/sticker.js';

export default {
  name: 'stickercrop',
  aliases: ['scrop', 'stikercrop'],
  description: 'Sticker dipotong penuh (tanpa area kosong)',
  usage: '(kirim/balas gambar, video, atau GIF)',
  tokenCost: 1,
  cooldown: 5,

  async execute(ctx) {
    const visual = findVisual(ctx);
    if (!visual) throw new UserError('Kirim atau balas gambar/video/GIF dengan command ini.');
    if (visual.info.lottie) throw new UserError('Sticker Lottie (animasi .was) belum didukung.');

    await ctx.reply('⏳ Sticker sedang diproses...');
    const buffer = await downloadMedia(ctx.app, visual.source);
    const webp = await visualToSticker(buffer, visual.info, { crop: true });
    await ctx.send({ sticker: webp, isAnimated: Boolean(visual.info.animated) }, { quoted: ctx.msg });
  }
};
